# Accessibility

The plugin adds a settings page and one field in the feed editor to Tiny Tiny RSS. The aim for both is [WCAG 2.2](https://www.w3.org/TR/WCAG22/) level AA. Nobody has certified it.

## What works

- Buttons and fields are Tiny Tiny RSS's own controls and are used with the keyboard like the rest of its preferences
- Every setting has its explanation as text right under it, nothing opens on hover
- Results are announced by screen readers when they arrive
- Results are written as text ("Yes", "Never", "Errors"), never shown by colour alone
- axe-core finds no problem in the [demo](https://p6g9yhk6.github.io/fu_cloudflare/), which is the plugin's own settings page, in light, dark and at phone width. That's checked on every change (`tests/demo_test.mjs`)

## Known limits

- The page is also checked in a real Tiny Tiny RSS (`tests/page_test.mjs`), but only the plugin's own part of it. It hasn't been tested by someone who relies on a screen reader
- Problems in Tiny Tiny RSS itself can't be fixed here

## Reporting a problem

[Open an issue](https://github.com/P6g9YHK6/fu_cloudflare/issues/new/choose) and say what got in the way, and which screen reader, keyboard or setting is used. The browser and Tiny Tiny RSS versions help too.
