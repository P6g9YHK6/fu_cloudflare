# Security policy

## Supported versions

Only the latest commit on `master` gets fixes. Update before reporting.

## Reporting a vulnerability

Please don't open a public issue. Use **Report a vulnerability** on the [Security tab](https://github.com/P6g9YHK6/fu_cloudflare/security/advisories/new) instead, so it stays private until a fix is out.

Include the plugin version or commit, the Tiny Tiny RSS and PHP versions, and steps to reproduce. I'll reply within a few days.

## Scope

Things that matter most:

- The prefs tab and its AJAX handlers (missing access checks, CSRF, XSS in the settings or the scan table)
- Server-side request forgery through the FlareSolverr URL, the Test Feed Fetch box or the inter-plugin API
- Titles and errors from feeds or FlareSolverr running as code in the settings page
- Cookies or credentials from a feed leaking to another feed or user
- Anything that lets one tt-rss user change another user's feeds or settings

Out of scope: bugs in FlareSolverr or tt-rss themselves (report those upstream), and a FlareSolverr instance exposed to the internet without auth.

🐤
