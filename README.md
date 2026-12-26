# fu_cloudflare

[![CI](https://github.com/P6g9YHK6/fu_cloudflare/actions/workflows/ci.yml/badge.svg)](https://github.com/P6g9YHK6/fu_cloudflare/actions/workflows/ci.yml)
[![Version](https://img.shields.io/github/v/tag/P6g9YHK6/fu_cloudflare?sort=semver&filter=v*&label=version)](https://github.com/P6g9YHK6/fu_cloudflare/tags)
[![Challenges Solved](https://img.shields.io/github/downloads/P6g9YHK6/fu_cloudflare/usage-counter/total?label=challenges%20solved)](https://github.com/P6g9YHK6/fu_cloudflare/releases/tag/usage-counter)
[![License](https://img.shields.io/github/license/P6g9YHK6/fu_cloudflare)](LICENSE)

*Just a moment... done.*

Tiny Tiny RSS plugin to bypass Cloudflare protection for RSS feeds using FlareSolverr.

> [!NOTE]
> This project is feature complete. No activity on the repo does not mean it's dead, just that there is nothing more to do. If something needs changing, please [open an issue](https://github.com/P6g9YHK6/fu_cloudflare/issues).

**[Try the settings in the browser](https://p6g9yhk6.github.io/fu_cloudflare/)**: a demo of the real page, nothing to install.

<img width="1140" height="773" alt="The plugin's settings in the dark theme: mode set to Auto-detect Cloudflare, connection mode Cookie passthrough, timeout, FlareSolverr URL, retry settings and a save button" src="https://github.com/user-attachments/assets/9d2fd314-ab2e-448b-a70f-7a383e572703" />
<img width="1130" height="523" alt="Statistics with 15855 successful fetches and 518 challenges, the Scan Now button, and a list of feeds found behind Cloudflare with how often each was challenged" src="https://github.com/user-attachments/assets/dcdb578e-4ae3-411d-912e-33410a882f0c" />

<img width="718" height="580" alt="The Plugins tab of the feed editor, with FlareSolverr set to Default, Always bypass or Never use for this feed" src="https://github.com/user-attachments/assets/204946c1-1bd9-4a5f-8a80-3566bc115120" />

## Quick start

1. Start [FlareSolverr](https://github.com/FlareSolverr/FlareSolverr), for example with Docker:

   ```
   docker run -d --name flaresolverr -p 8191:8191 ghcr.io/flaresolverr/flaresolverr:latest
   ```

2. Clone the plugin into Tiny Tiny RSS, then enable it in Preferences → Plugins:

   ```
   cd /path/to/tt-rss/plugins.local
   git clone https://github.com/P6g9YHK6/fu_cloudflare.git
   ```

3. In Preferences → Feeds → Plugins → Cloudflare Bypass, check the FlareSolverr address, press **Save**, then **Test connection**.

Feeds behind Cloudflare are found and solved from the next update on. Updating the plugin is a `git pull` in its folder.

## Features

- **Finds the blocked feeds by itself**: a quick request shows whether a feed is behind a Cloudflare challenge, and only those go through FlareSolverr
- **Choice per feed**: always or never use FlareSolverr, set in the feed editor
- **Three connection modes**: reuse the clearance cookies, keep a browser session open, or a fresh browser each time
- **Tries again** when a challenge isn't solved, with growing delays and a longer timeout
- **Tests and statistics** in the settings: connection test, test fetch for any address, a scan of every subscribed feed, counts per feed
- **Usable by other plugins**, see [the API](#for-plugin-developers-inter-plugin-api)

## Usage

Nothing to do per feed in the default mode. To force or forbid FlareSolverr for one feed: right-click it, Edit feed, and pick an option under **Cloudflare Bypass**. **Scan feeds** in the settings lists which feeds answer with a challenge.

## Configuration

In Preferences → Feeds → Plugins → Cloudflare Bypass. Settings are per Tiny Tiny RSS user.

| Setting | Default | What it does |
|---|---|---|
| FlareSolverr address | `http://localhost:8191` | Must be reachable from the Tiny Tiny RSS server or container |
| Feeds that use it | Automatic | **Automatic** looks for a challenge at each update, or only chosen feeds, all feeds, none |
| Between requests | Keep the cookies | **Keep the cookies** sends the clearance cookies along, **Keep a browser open** in FlareSolverr takes 100 to 200 MB, **Keep nothing** starts a fresh browser each time |
| Count solved challenges on GitHub | on | See [Good to know](#good-to-know) |

Under **Advanced**:

| Setting | Default | What it does |
|---|---|---|
| Longest wait for a page | 60000 ms | How long FlareSolverr may take |
| Requests at the same time | 2 | 0 for no limit |
| Try again when it fails | on | When a request fails or the challenge isn't solved |
| Number of tries, first pause, longer pause each time | 5, 1 s, 2 | Waits 1, 2, 4, 8 and 16 seconds |
| A browser for each feed | off | Instead of a shared one |

## Good to know

- **Nothing happens until the settings are saved once**, even if the FlareSolverr address shown is already right.
- **The usage counter is on by default.** Each solved feed downloads a tiny file from this repo's GitHub releases, which feeds the "challenges solved" badge. GitHub sees the server's IP address, as with any download; no feed or address is sent. It can be turned off in the settings.
- **Feeds with a login or password are never sent to FlareSolverr**, which can't log in to them.
- **`localhost` inside a container is the container itself.** With Docker, use the FlareSolverr container's name, such as `http://flaresolverr:8191`.
- **FlareSolverr has no password.** Keep it off the internet.
- **Not every challenge can be solved.** That part is up to FlareSolverr; the feed then keeps its old articles and Tiny Tiny RSS shows its usual error.

## Troubleshooting

If feeds are still failing:

1. Press **Test connection** in the settings to see if FlareSolverr can be reached.
2. Try the feed's address in **Test feed**: it shows every step.
3. Run `php update.php --update-feed <id> --log-level 1` and look for the `fu_cloudflare:` lines.
4. Press **Start over** to forget the cookies and start a new browser in FlareSolverr.
5. Raise **Longest wait for a page** (under Advanced) if the challenge takes longer, for example to 120000 ms.
6. If every request is counted as **Skipped**, an update was killed halfway and its slot is still taken: delete `fu_cloudflare_semaphore` from the server's temporary folder.
7. Look at FlareSolverr's own log: `docker logs flaresolverr`.

## For Plugin Developers: Inter-Plugin API

Other tt-rss plugins that fetch arbitrary URLs (for example, full-text article extraction)
can reuse this plugin's FlareSolverr connection instead of fetching directly and getting
blocked by Cloudflare. Grab the plugin instance from the host and call its public methods:

```php
$fu_cloudflare = PluginHost::getInstance()->get_plugin('fu_cloudflare');

if ($fu_cloudflare && method_exists($fu_cloudflare, 'is_flaresolverr_enabled') && $fu_cloudflare->is_flaresolverr_enabled()) {
    $result = $fu_cloudflare->fetch_url_via_flaresolverr($url);

    if ($result !== false && !$fu_cloudflare->is_cloudflare_challenge($result)) {
        // $result is the fetched body, bypassed via FlareSolverr if needed
    } else {
        // still blocked or fu_cloudflare unavailable: fall back to a normal fetch
    }
} else {
    // fu_cloudflare not installed/enabled: fall back to a normal fetch
}
```

Available methods:

- **`is_flaresolverr_enabled(): bool`**: whether fu_cloudflare is configured and not
  globally disabled. Check this before calling the others.
- **`fetch_url_via_flaresolverr(string $url): string|false`**: fetches `$url`, routing
  through FlareSolverr with the configured retries if needed. Falls back to a plain direct
  fetch if FlareSolverr isn't reachable or can't solve the challenge, so the return value
  may still be a challenge page: always check it with `is_cloudflare_challenge()` before
  trusting it. This method is independent of the per-feed include/exclude lists in the
  Feeds prefs tab (those only affect the feed-fetching hook); it's meant for one-off URLs.
- **`is_url_cloudflare_challenged(string $url): bool`**: lightweight check (a plain HTTP
  request, no FlareSolverr) for whether `$url` is currently behind a Cloudflare challenge.
  Useful to decide whether it's worth calling `fetch_url_via_flaresolverr()` at all.
- **`is_cloudflare_challenge(string $data): bool`**: checks whether a response body looks
  like an unsolved Cloudflare challenge page. Use it on the result of
  `fetch_url_via_flaresolverr()` (or another fetch) to tell a real response apart from a
  block page.

## Version History

Releases from v3.6.0 on are on the [releases page](https://github.com/P6g9YHK6/fu_cloudflare/releases).

| Tag | Range | Description |
|---|---|---|
| **v1** | `d3c76c9` → `8e368e3` | initial commit, bare minimum plugin scaffold |
| **v2** | `6c211af` → `6f8fd53` | first feature-complete: Test Feed Fetch, per-feed sessions, stats, scan feeds, retry |
| **v3** | `806e557` → `8d339be` | major rewrite: 3 connection modes, 4 feed selectors, per-feed include/exclude, probe_cloudflare, cookie passthrough |
| **v3.5** | `6a70aa5` → `6cf5ccb` | UI card layout, per-feed challenge counters, help tooltips, URL validation, JSON save response, Notify.close fixes, session reset creates new session |
| **v3.6** | `f57fe92` → | inter-plugin API: `is_flaresolverr_enabled()`, `is_url_cloudflare_challenged()`, `fetch_url_via_flaresolverr()`, public `is_cloudflare_challenge()` so other plugins can reuse the FlareSolverr connection |

## Build

Nothing to build. The tests need PHP with curl, and Node for the syntax check:

```
php -l init.php && node --check init.js
php tests/plugin_test.php
```

The [demo](https://p6g9yhk6.github.io/fu_cloudflare/) is built from the plugin's own settings page and script. Its test needs Chrome or Chromium:

```
php site/build.php _site
npm ci && node tests/demo_test.mjs _site
```

CI runs these on PHP 8.2 to 8.4, `composer validate`, actionlint and shellcheck, the demo in headless Chrome, and a smoke test in a real Tiny Tiny RSS (`tests/smoke_test.sh`): it saves the settings, tests, scans and updates feeds, with stand-ins for Cloudflare and FlareSolverr.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), the [code of conduct](CODE_OF_CONDUCT.md) and [ACCESSIBILITY.md](ACCESSIBILITY.md). Security problems go through [SECURITY.md](SECURITY.md), privately.

## Acknowledgments

- [Tiny Tiny RSS](https://tt-rss.org/)
- [FlareSolverr](https://github.com/FlareSolverr/FlareSolverr)

## License

[MPL-2.0](LICENSE)

<p align="center"><em>Checking if the visitor is human... it was a feed reader all along.</em></p>
