#!/usr/bin/env bash
# Release check, run by the release workflow and by scripts/release.sh before it pushes: the tag and init.php have the
# same version, it went up, and (in CI) the tag is on master.
#   scripts/check-release.sh <tag> [--local]
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1
tag=${1:?usage: check-release.sh <tag> [--local]}
version=${tag#v}
fail=0
check() { if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1"; echo "     expected: $2"; echo "     got:      $3"; fail=$((fail + 1)); fi; }

check 'the tag is vX.Y.Z' yes "$([[ "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] && echo yes || echo no)"
check 'init.php has the version' "$version" "$(sed -n 's/.*const VERSION = "\([0-9.]*\)".*/\1/p' init.php)"
previous=$(git tag -l 'v*' | grep -vx "$tag" | sort -V | tail -n1)
check "it went up from ${previous:-nothing}" "$tag" "$(printf '%s\n' "$previous" "$tag" | sort -V | tail -n1)"
if [ "${2:-}" != --local ]; then
  check 'the tag is on master' yes "$(git merge-base --is-ancestor "$tag^{commit}" origin/master && echo yes || echo no)"
fi

[ "$fail" = 0 ] && echo "all passed" || echo "$fail failed"
exit $((fail > 0))
