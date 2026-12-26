<?php
// Runs the plugin against a stand-in for Cloudflare, websites and FlareSolverr (router.php).
//     php tests/plugin_test.php
error_reporting(-1);
$warnings = [];
set_error_handler(function ($type, $message, $file, $line) use (&$warnings) {
	$warnings[] = "$message (" . basename($file) . ":$line)";
	return true;
});

require __DIR__ . "/stubs.php";
require __DIR__ . "/../init.php";

$failed = 0;
function check(string $what, $expected, $got): void {
	global $failed;
	if ($expected === $got) {
		echo "ok   $what\n";
	} else {
		echo "FAIL $what\n     expected: " . json_encode($expected) . "\n     got:      " . json_encode($got) . "\n";
		$failed++;
	}
}

$state = tempnam(sys_get_temp_dir(), "fu-state");
$probe = stream_socket_server("tcp://127.0.0.1:0");
$port = (int)substr(strrchr(stream_socket_get_name($probe, false), ":"), 1);
fclose($probe);
$php = getenv("TEST_PHP") ?: PHP_BINARY;
$server = proc_open([$php, "-S", "127.0.0.1:$port", __DIR__ . "/router.php"],
	[1 => ["file", "/dev/null", "w"], 2 => ["file", "/dev/null", "w"]], $pipes, null,
	["FU_STATE" => $state, "PATH" => getenv("PATH")]);
register_shutdown_function(function () use ($server, $state) {
	proc_terminate($server);
	@unlink($state);
});
for ($i = 0; $i < 100 && !@fsockopen("127.0.0.1", $port); $i++) usleep(50000);
$warnings = []; // the tries before it was up
$site = "http://127.0.0.1:$port";

/** A fresh plugin, as after saving the settings page. */
function plugin(array $settings = []): array {
	global $site, $state;
	file_put_contents($state, "");
	$host = new PluginHost();
	$host->data = $settings + ["flaresolverr_url" => $site, "retry_count" => 1, "retry_base_delay" => 0.1,
		"usage_ping_enabled" => "0"];
	$plugin = new Fu_Cloudflare();
	$plugin->init($host);
	$plugin->use_db(new FakeDb([
		["id" => 1, "title" => "Mine", "feed_url" => "$site/open", "owner_uid" => 1],
		["id" => 2, "title" => "Somebody else's", "feed_url" => "$site/closed", "owner_uid" => 2],
	]));
	return [$plugin, $host];
}

function fetch(Fu_Cloudflare $plugin, string $path, int $feed = 1, string $login = "", string $pass = "") {
	global $site;
	return $plugin->hook_fetch_feed("", $site . $path, 1, $feed, 0, $login, $pass);
}

/** Requests FlareSolverr got to fetch a page (without the warm up of a session). */
function solves(): array {
	global $state;
	$requests = array_map(fn($line) => json_decode($line, true), file($state));
	return array_values(array_filter($requests, fn($r) =>
		($r["cmd"] ?? "") === "request.get" && $r["url"] !== "about:blank"));
}

function answer(callable $call): array {
	ob_start();
	$call();
	return json_decode(ob_get_clean(), true) ?? [];
}

function title($feed): string {
	return preg_match("/<title>(.*?)</", (string)$feed, $m) ? $m[1] : (string)$feed;
}

[$plugin, $host] = plugin();
check("it takes part in fetching and in the settings", 4, count($host->hooks));
check("a feed behind Cloudflare is solved", "Solved", title(fetch($plugin, "/closed")));
check("a feed without Cloudflare doesn't use FlareSolverr", ["Open", 1],
	[title(fetch($plugin, "/open")), count(solves())]);
check("both are counted", ["ok" => 1, "nochallenge" => 1], json_decode($host->data["stats_per_feed"], true)[1]);

[$plugin, $host] = plugin();
fetch($plugin, "/closed");
fetch($plugin, "/closed");
check("the clearance cookie is used again, with settings left as they come", "cf_clearance",
	solves()[1]["cookies"][0]["name"] ?? null);

[$plugin] = plugin();
check("a feed with a password is left to Tiny Tiny RSS", ["", 0],
	[fetch($plugin, "/password", 1, "reader", "secret"), count(solves())]);

[$plugin] = plugin(["excluded_feeds" => [1]]);
check("an excluded feed is left alone", ["", 0], [fetch($plugin, "/closed"), count(solves())]);
[$plugin] = plugin(["mode" => "disabled", "enabled_feeds" => [1]]);
check("disabled means disabled", "", fetch($plugin, "/closed"));
[$plugin] = plugin(["mode" => "per_feed", "enabled_feeds" => [2]]);
check("per-feed mode only takes chosen feeds", ["", "Solved"],
	[fetch($plugin, "/closed", 1), title(fetch($plugin, "/closed", 2))]);

[$plugin, $host] = plugin(["max_timeout" => 60000]);
check("a challenge is tried again", "Second try", title(fetch($plugin, "/second-try")));
check("and the timeout goes back", [60000, 120000, 60000],
	[solves()[0]["maxTimeout"], solves()[1]["maxTimeout"], $host->data["max_timeout"]]);

[$plugin, $host] = plugin();
check("an unsolved challenge never reaches the feed", "", fetch($plugin, "/unsolvable"));
check("and is counted as one", 1, $host->data["stats_requests_challenge"]);
[$plugin, $host] = plugin();
check("a failing FlareSolverr leaves the feed to Tiny Tiny RSS", "", fetch($plugin, "/broken"));
check("and is counted as an error", 1, $host->data["stats_requests_failed"]);
[$plugin] = plugin(["flaresolverr_url" => "http://127.0.0.1:1"]);
check("so does an unreachable one", "", fetch($plugin, "/closed"));

[$plugin] = plugin();
check("other plugins can use it", [true, true, false, "Solved"], [$plugin->is_flaresolverr_enabled(),
	$plugin->is_url_cloudflare_challenged("$site/closed"), $plugin->is_url_cloudflare_challenged("$site/open"),
	title($plugin->fetch_url_via_flaresolverr("$site/closed"))]);

[$plugin] = plugin();
$_SESSION["uid"] = 1;
$scan = answer(fn() => $plugin->scanFeeds());
check("the scan lists the user's own feeds only", ["Mine"], array_column($scan["feeds"], "title"));
check("the connection test answers", [true, "3.4.6"],
	[($test = answer(fn() => $plugin->testFlareSolverr()))["success"], $test["version"] ?? null]);
$_POST = ["test_url" => "$site/closed"];
check("the test fetch shows the feed's title", 1,
	preg_match('/title="Solved".*SUCCESS/', end(answer(fn() => $plugin->testFetchFeed())["steps"])["detail"]));

[$plugin, $host] = plugin();
$_POST = ["flaresolverr_url" => "not an address"];
check("a wrong address isn't saved", [false, $site],
	[answer(fn() => $plugin->save())["success"], $host->data["flaresolverr_url"]]);
$_POST = ["fu_cloudflare_mode" => "exclude"];
$plugin->hook_prefs_save_feed(1);
check("the feed editor's choice is kept", [1], array_values($host->data["excluded_feeds"]));
$_POST = ["feed_id" => 1];
answer(fn() => $plugin->resetFeedOverride());
check("and can be reset", [], $host->data["excluded_feeds"]);

check("no PHP warnings on the way", [], array_values(array_unique($warnings)));
echo $failed ? "$failed failed\n" : "all passed\n";
exit($failed ? 1 : 0);
