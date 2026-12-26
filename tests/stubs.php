<?php
// The few parts of Tiny Tiny RSS the plugin uses. The smoke test runs it in the real one.
class Plugin {
	/** @var PDO|FakeDb */
	protected $pdo;
	public function use_db($pdo): void { $this->pdo = $pdo; }
}

class PluginHost {
	const HOOK_FETCH_FEED = "hook_fetch_feed";
	const HOOK_PREFS_TAB = "hook_prefs_tab";
	const HOOK_PREFS_EDIT_FEED = "hook_prefs_edit_feed";
	const HOOK_PREFS_SAVE_FEED = "hook_prefs_save_feed";
	public array $hooks = [];
	public array $data = [];

	function add_hook(string $type, Plugin $sender): void { $this->hooks[] = $type; }
	function get(Plugin $sender, string $name, $default = false) { return $this->data[$name] ?? $default; }
	function set(Plugin $sender, string $name, $value): void { $this->data[$name] = $value; }
	function get_array(Plugin $sender, string $name, array $default = []): array {
		return is_array($this->data[$name] ?? null) ? $this->data[$name] : $default;
	}
}

class Debug {
	const LOG_VERBOSE = 1;
	public static array $lines = [];
	static function log(string $line, int $level = 0): void { self::$lines[] = $line; }
}

/** Answers the plugin's feed queries, for one owner when the query asks for one. */
class FakeDb {
	public function __construct(private array $feeds) { }
	private function rows(string $sql, array $args): ArrayIterator {
		return new ArrayIterator(array_values(array_filter($this->feeds, fn($feed) => str_contains($sql, " IN (")
			? in_array($feed["id"], $args) : !str_contains($sql, "owner_uid") || $feed["owner_uid"] == end($args))));
	}
	public function query(string $sql): ArrayIterator { return $this->rows($sql, []); }
	public function prepare(string $sql): object {
		return new class(fn($args) => $this->rows($sql, $args)) implements IteratorAggregate {
			private ArrayIterator $rows;
			public function __construct(private Closure $run) { }
			public function execute(array $args = []): bool { $this->rows = ($this->run)($args); return true; }
			public function getIterator(): Iterator { return $this->rows; }
		};
	}
}

function __(string $text): string { return $text; }
function clean($text) { return is_string($text) ? trim(strip_tags($text)) : $text; }
function checkbox_to_sql_bool($value): bool { return $value === "on" || $value === "1"; }
