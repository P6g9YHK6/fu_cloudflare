<?php
// Builds the demo: the plugin's real settings page and init.js, with demo.js playing Tiny Tiny RSS and FlareSolverr.
//     php site/build.php <output folder>
namespace Controls {
	function pluginhandler_tags($plugin, string $method): string {
		return "<input type='hidden' name='method' value='$method'>";
	}
	function submit_tag(string $text): string { return "<button type='submit'>" . htmlspecialchars($text) . "</button>"; }
	function checkbox_tag(string $name, bool $checked, string $value = "", array $attributes = [], string $id = ""): string {
		return "<input type='checkbox' name='$name' id='$id'" . ($checked ? " checked" : "") . ">";
	}
}

namespace {
	require __DIR__ . "/../tests/stubs.php";
	require __DIR__ . "/../init.php";

	$out = $argv[1] ?? die("usage: php site/build.php <output folder>\n");
	$feeds = json_decode(file_get_contents(__DIR__ . "/feeds.json"), true);
	$host = new PluginHost();
	$host->data = [
		"enabled_feeds" => [], "excluded_feeds" => [],
		"stats_requests_ok" => 412, "stats_requests_challenge" => 9, "stats_requests_failed" => 2,
		"challenges_per_feed" => json_encode(array_column(array_filter($feeds, fn($f) => $f["cloudflare"]), "challenged", "id")),
	];
	$plugin = new Fu_Cloudflare();
	$plugin->init($host);
	$plugin->use_db(new FakeDb($feeds));

	$render = function (callable $hook): string {
		ob_start();
		$hook();
		// the icon font comes with Tiny Tiny RSS
		return str_replace("<i class='material-icons'>flash_on</i>", "<span aria-hidden='true'>⚡</span>", ob_get_clean());
	};
	$settings = $render(fn() => $plugin->hook_prefs_tab("prefFeeds"));
	// the title of the pane is an attribute, Tiny Tiny RSS makes the bar out of it
	$settings = preg_replace('/<div dojoType=.dijit\.layout\.AccordionPane.\s+title="([^"]*)">/',
		'<h3 class="pane-title">$1</h3><div class="pane">', $settings, 1, $found);
	if ($found !== 1) die("The settings page has no pane title, see site/build.php\n");

	$page = strtr(file_get_contents(__DIR__ . "/index.html"), [
		"{{settings}}" => $settings,
		"{{editor}}" => $render(fn() => $plugin->hook_prefs_edit_feed(0)),
		"{{feeds}}" => json_encode($feeds, JSON_HEX_TAG),
		"{{css}}" => $plugin->get_prefs_css(),
	]);
	@mkdir($out, 0755, true);
	file_put_contents("$out/index.html", $page);
	foreach (["demo.js", "style.css", "favicon.svg", "404.html"] as $file) copy(__DIR__ . "/$file", "$out/$file");
	copy(__DIR__ . "/../init.js", "$out/init.js");
	echo "Built $out\n";
}
