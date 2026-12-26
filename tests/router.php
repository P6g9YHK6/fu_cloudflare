<?php
// Stand-in for the internet, for plugin_test.php and the smoke test: websites with and without Cloudflare, and a
// FlareSolverr at /v1. What was asked is kept in $FU_STATE, one JSON line per request.
$path = parse_url($_SERVER["REQUEST_URI"], PHP_URL_PATH);
$state = getenv("FU_STATE");
$input = file_get_contents("php://input");
$request = json_decode($input, true) ?: [];
file_put_contents($state, json_encode(["path" => $path] + $request) . "\n", FILE_APPEND | LOCK_EX);

function feed(string $title): string {
	return "<?xml version='1.0'?><rss version='2.0'><channel><title>$title</title><link>http://example.org/</link>" .
		"<item><title>Article of $title</title><link>http://example.org/" . md5($title) . "</link>" .
		"<guid>" . md5($title) . "</guid></item></channel></rss>";
}

function challenge(): string {
	return "<html><head><title>Just a moment...</title></head><body></body></html>";
}

function solution(string $body): void {
	echo json_encode(["status" => "ok", "version" => "3.4.6", "solution" => [
		"response" => $body, "status" => 200, "headers" => ["Content-Type" => "text/xml"], "userAgent" => "Solver/1.0",
		"cookies" => [["name" => "cf_clearance", "value" => "solved"]]]]);
}

if ($path === "/v1") {
	header("Content-Type: application/json");
	$target = parse_url($request["url"] ?? "", PHP_URL_PATH) ?: "";
	if ($request["cmd"] === "sessions.create") {
		echo json_encode(["status" => "ok", "session" => "session-" . substr(md5(microtime()), 0, 8)]);
	} elseif ($target === "/unsolvable") {
		solution(challenge());
	} elseif ($target === "/broken") {
		http_response_code(500);
		echo json_encode(["status" => "error", "message" => "Error solving the challenge"]);
	} elseif ($target === "/second-try") {
		$asked = substr_count(file_get_contents($state), '"cmd":"request.get","url":' . json_encode($request["url"]));
		solution($asked < 2 ? challenge() : feed("Second try"));
	} else {
		solution(feed("Solved"));
	}
} elseif ($path === "/open") {
	header("Content-Type: text/xml");
	echo feed("Open");
} elseif ($path === "/password") {
	if (($_SERVER["PHP_AUTH_USER"] ?? "") !== "reader") {
		header("WWW-Authenticate: Basic");
		http_response_code(401);
		echo "<html><body>Password needed</body></html>";
	} else {
		header("Content-Type: text/xml");
		echo feed("Password");
	}
} else {
	http_response_code(403);
	echo challenge();
}
