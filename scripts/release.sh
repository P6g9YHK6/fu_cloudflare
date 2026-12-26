#!/usr/bin/env bash
# Cuts a release from master: sets the version in init.php, commits, tags vX.Y.Z and pushes. The tag does the rest:
# release.yml checks it and writes the GitHub Release.
#
#   scripts/release.sh          next version from the commit types (cliff.toml)
#   scripts/release.sh 3.7.0    exact version (needed for the first one, older tags aren't X.Y.Z)
#
# Needs uv (git-cliff runs through uvx) and an authenticated gh.
set -euo pipefail

die() { echo "release: $*" >&2; exit 1; }
cliff() { uvx -q git-cliff@2.14.2 "$@"; }

cd "$(git rev-parse --show-toplevel)"
[ "$(git branch --show-current)" = master ] || die "releases are cut from master"
[ -z "$(git status --porcelain)" ] || die "working tree isn't clean"
git fetch -q origin master --tags
sha=$(git rev-parse HEAD)
[ "$sha" = "$(git rev-parse origin/master)" ] || die "master isn't in sync with origin/master, pull or push first"

tag=${1:-$(cliff --bumped-version)}
tag=v${tag#v}
git rev-parse -q --verify "refs/tags/$tag" > /dev/null && die "$tag already exists"

# a commit that only touched docs has no run of its own: start one with `gh workflow run ci.yml`
ci=$(gh run list --workflow ci.yml --commit "$sha" --json conclusion -q '.[0].conclusion')
[ "$ci" = success ] || die "CI on ${sha:0:7} is '${ci:-missing}', not success"

previous=$(git tag -l 'v*' | sort -V | tail -n1)
echo "Releasing $tag (last release: $previous)"
echo
cliff --tag "$tag" "$previous.."
echo
read -rp "Push $tag? [y/N] " answer
[ "$answer" = y ] || die "aborted, nothing changed"

sed -i "s/const VERSION = \"[0-9.]*\"/const VERSION = \"${tag#v}\"/" init.php
scripts/check-release.sh "$tag" --local || die "the release check failed, nothing pushed (git checkout init.php to undo)"
git diff --quiet || git commit -q -m "release: ${tag#v}" init.php
git tag -a "$tag" -m "$tag"
# atomic, so a rejected push doesn't leave a tag on GitHub for a commit that never landed
git push -q --atomic origin master "$tag"
echo "Pushed $tag"
