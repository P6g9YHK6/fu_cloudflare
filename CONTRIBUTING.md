# Contributing

Bug reports, ideas and pull requests are welcome. The plugin is feature complete, so for anything bigger than a small fix, open an issue first so we can agree on the approach.

## Running it

Clone the repo into `plugins.local` of a Tiny Tiny RSS install and enable it, see [Installation](README.md#installation). A local FlareSolverr in Docker is enough to test with.

## Before opening a pull request

```bash
php -l init.php && node --check init.js    # must pass
```

CI runs the same on PHP 8.2 to 8.4, plus `composer validate` and actionlint. Also try the change against a real Cloudflare-protected feed with **Test Feed Fetch**.

## Style

- Match the surrounding code: tabs in PHP and JS, like the rest of tt-rss
- Keep pull requests focused on one thing
- Contributions are under the [MPL-2.0](LICENSE), same as the rest of the project
