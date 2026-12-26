# Contributing

Bug reports, ideas and pull requests are welcome. The plugin is feature complete, so for anything bigger than a small fix, open an issue first to agree on the approach. Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md).

## Running it

Clone the repo into `plugins.local` of a Tiny Tiny RSS install and enable it, see [Quick start](README.md#quick-start). A local FlareSolverr in Docker is enough to test with.

## Before opening a pull request

```bash
php -l init.php && node --check init.js    # must pass
php tests/plugin_test.php                  # must pass
```

If the settings page changed, also run the demo test, see [Build](README.md#build).

CI runs the same on PHP 8.2 to 8.4 and tries the plugin in a real Tiny Tiny RSS (`tests/smoke_test.sh`, made for GitHub's runners only). Cloudflare and FlareSolverr are stand-ins there, so also try a change to the fetching on a real protected feed with **Test feed**.

## Commits

A type, then one sentence in sentence case that says what changes, for the user where possible: `feat: Show stats per feed`, `fix: ...`, `docs: ...`. Types: feat, fix, docs, build, ci, test, chore, refactor; `feat!:` when someone upgrading has to change something.

## Versions

The plugin is installed with `git clone`, so there are no releases. For a new version the maintainer sets it in `init.php`, adds a row to the version history in the README and tags it, like `v3.6`.

## Style

- Match the surrounding code: tabs in PHP and JS, like the rest of Tiny Tiny RSS
- Keep pull requests focused on one thing
- Contributions are under the [MPL-2.0](LICENSE), same as the rest of the project
