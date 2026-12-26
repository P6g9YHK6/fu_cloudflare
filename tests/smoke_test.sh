#!/usr/bin/env bash
# The plugin in a real Tiny Tiny RSS, set up and used like a person does: enable it, save the settings, test, scan,
# then update feeds. router.php stands in for the websites, Cloudflare and FlareSolverr.
# Made for GitHub's Ubuntu runners: it takes over their PostgreSQL, so don't run it elsewhere.
#
#     tests/smoke_test.sh <empty folder for Tiny Tiny RSS>
set -euo pipefail

[ -n "${CI:-}" ] || { echo "Only meant for CI, see the comment at the top" >&2; exit 1; }
commit=eb020ee52d32238344959f468b6c91b7d3f46fea # tt-rss, 2026-12-23
here=$(cd "$(dirname "$0")" && pwd)
dir=$1
site=http://127.0.0.1:8481
rss=http://127.0.0.1:8480
failed=0

check() { # what, expected, got
  if [ "$2" = "$3" ]; then echo "ok   $1"; else
    echo "FAIL $1"; echo "     expected: $2"; echo "     got:      $3"; failed=$((failed + 1)); fi
}
contains() { # what, expected part, text
  if [[ "$3" == *"$2"* ]]; then echo "ok   $1"; else
    echo "FAIL $1"; echo "     expected: $2"; echo "     got:      ${3:0:300}"; failed=$((failed + 1)); fi
}
sql() { PGPASSWORD=ttrss psql -qtA -v ON_ERROR_STOP=1 -h 127.0.0.1 -U ttrss ttrss -c "$1"; }

mkdir -p "$dir"
git -C "$dir" init -q
git -C "$dir" fetch -q --depth 1 https://github.com/tt-rss/tt-rss.git "$commit"
git -C "$dir" checkout -q FETCH_HEAD
sudo systemctl start postgresql
sudo -u postgres psql -q -c "create role ttrss login password 'ttrss'" \
  -c "create database ttrss owner ttrss encoding 'UTF8' template template0"

export TTRSS_DB_HOST=127.0.0.1 TTRSS_DB_PORT=5432 TTRSS_DB_USER=ttrss TTRSS_DB_NAME=ttrss TTRSS_DB_PASS=ttrss
export TTRSS_SELF_URL_PATH=$rss TTRSS_PLUGINS=auth_internal
mkdir -p "$dir/plugins.local/fu_cloudflare"
cp "$here/../init.php" "$here/../init.js" "$here/../init.css" "$dir/plugins.local/fu_cloudflare/"
cd "$dir"
php update.php --update-schema=force-yes > /dev/null
php update.php --user-set-password admin:test-pass > /dev/null
sql "insert into ttrss_user_prefs2 (owner_uid, pref_name, value)
     select id, '_ENABLED_PLUGINS', 'fu_cloudflare' from ttrss_users where login = 'admin'"
while read -r feed title; do
  sql "insert into ttrss_feeds (owner_uid, title, feed_url) select id, '$title', '$site/$feed' from ttrss_users where login = 'admin'"
done << 'E'
closed Comic of the Day
open Garden Notes
unsolvable Security Digest
E

FU_STATE=$dir/requests.log PHP_CLI_SERVER_WORKERS=4 php -S 127.0.0.1:8481 "$here/router.php" > "$dir/router.log" 2>&1 &
PHP_CLI_SERVER_WORKERS=4 php -S 127.0.0.1:8480 -t . > "$dir/server.log" 2>&1 &
trap 'kill $(jobs -p) 2> /dev/null' EXIT
curl -sS --retry 20 --retry-delay 1 --retry-connrefused -o /dev/null "$rss/index.php"

jar=$dir/cookies
web() { curl -sS --max-time 60 -b "$jar" -c "$jar" "$@"; }
web -o /dev/null -d op=login -d login=admin -d password=test-pass "$rss/public.php"
token=$(web "$rss/prefs.php" | sed -n 's/.*__csrf_token = "\([^"]*\)".*/\1/p')
check "logged in" yes "$([ -n "$token" ] && echo yes || echo no)"
plugin() { # method, parameters...
  local method=$1; shift
  web -d op=PluginHandler -d plugin=fu_cloudflare -d "method=$method" -d "csrf_token=$token" "$@" "$rss/backend.php"
}

contains "the settings page has the plugin" "Cloudflare Bypass (fu_cloudflare)" \
  "$(web -d op=Pref_Feeds -d "csrf_token=$token" "$rss/backend.php" | grep -F "Cloudflare Bypass")"
contains "a wrong address is refused" '"success":false' "$(plugin save -d flaresolverr_url=nonsense)"
contains "the settings are saved" '"success":true' "$(plugin save -d mode=auto -d connection_mode=cookies \
  -d "flaresolverr_url=$site" -d retry_on_failure=on -d retry_count=1 -d retry_base_delay=0.1)"
contains "the connection test works" '"version":"3.4.6"' "$(plugin testFlareSolverr)"
contains "the test fetch gets through Cloudflare" SUCCESS "$(plugin testFetchFeed --data-urlencode "test_url=$site/closed")"
check "the scan finds the feeds behind Cloudflare" "Comic of the Day, Security Digest" \
  "$(plugin scanFeeds | python3 -c 'import json, sys; print(*[f["title"] for f in json.load(sys.stdin)["feeds"] if f["is_cloudflare"]], sep=", ")')"

if [ -d "$here/../node_modules" ]; then
  # the settings page in the real interface, light and dark
  node "$here/page_test.mjs" "$rss" "$dir/pictures" || failed=$((failed + 1))
fi

update() {
  php update.php --update-feed "$(sql "select id from ttrss_feeds where feed_url = '$site/$1'")" --log-level 1 \
    > "$dir/update-$1.log" 2>&1 || true
}
articles() {
  sql "select coalesce(string_agg(e.title, ','), '') from ttrss_entries e join ttrss_user_entries u on u.ref_id = e.id
       join ttrss_feeds f on f.id = u.feed_id where f.feed_url = '$site/$1'"
}
for feed in open closed unsolvable; do update $feed; done
check "a feed without Cloudflare gets its articles" "Article of Open" "$(articles open)"
check "a feed behind Cloudflare gets its articles" "Article of Solved" "$(articles closed)"
check "a challenge that can't be solved adds nothing" "" "$(articles unsolvable)"
contains "and says so in the log" "returned a challenge" "$(cat "$dir/update-unsolvable.log")"
check "no error from the plugin in the event log" 0 \
  "$(sql "select count(*) from ttrss_error_log where filename like '%fu_cloudflare%'")"
check "nothing was sent to the usage counter" 0 "$(grep -c usage-counter "$dir/requests.log" || true)"

[ "$failed" = 0 ] && echo "all passed" || echo "$failed failed"
exit $((failed > 0))
