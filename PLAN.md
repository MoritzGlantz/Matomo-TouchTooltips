# Plan: TouchTooltips plugin for Matomo 6

Tap to show tooltips on touch devices. The first tap shows the tooltip, a second tap runs the link or action, and tapping elsewhere closes it. Mouse and keyboard behaviour stays the same.

0.1.0 is installed on the Matomo 6.0.1 server; there the first tap was blocked but showed no tooltip (fixed in 0.1.1, see 5. below). 0.1.1 worked only some of the time (fixed in 0.1.2, see 6. and 7. below). 0.1.2 passes the test page (below) in Chrome with scripted touch events and in Safari on the iOS Simulator; it also works on a real phone in Matomo. VoiceOver is still untested.

## Files

| File | Purpose |
| --- | --- |
| `plugin.json` | Plugin metadata. |
| `TouchTooltips.php` | Adds the JS and stylesheet to Matomo's asset bundle. |
| `javascripts/touchTooltips.js` | The tap behaviour. |
| `stylesheets/touchTooltips.less` | `cursor: pointer` on touch, so iOS sends click events for the icons. |
| `README.md`, `CHANGELOG.md`, `docs/faq.md`, `screenshots/` | Shown on the Matomo Marketplace. |
| `LICENSE` | GPL v3, copied from Matomo. |
| `scripts/build.sh` | Builds `dist/TouchTooltips-<version>.zip` for manual installation. |
| `.github/workflows/release.yml` | On a version tag: builds the zip and creates a GitHub release. |

## Changes since the first draft

1. **iOS click events for icons.** iOS Safari doesn't send `click` up to `document` from elements it doesn't treat as clickable. The stylesheet gives tooltip targets `cursor: pointer` on devices without hover.
2. **Keyboard and assistive technology.** Clicks with `event.detail === 0` (keyboard, VoiceOver, scripts) are never blocked, even right after a touch.
3. **Scope.** Matomo attaches the jQuery UI tooltip to every dashboard widget (`Widget.vue`, `v-tooltips`; checked against Matomo 6.0.1). The plugin now only handles the Live plugin's tooltip hosts: `#visitsLive` and any host whose `items` option includes `.visitorLogIconWithDetails` (set by `initializeVisitorActions()` and the real-time widget).
4. **Stale state.** A second tap only runs the action while the tooltip is actually open.
5. **Off-screen tooltip (0.1.1).** The Live tooltips use `track: true`, which only positions the tooltip on `mousemove`, and Matomo's CSS parks tooltips at `-28000px`. A tap sends no `mousemove`, so the plugin now positions the tooltip at the tap point after opening it.
6. **Missing clicks (0.1.2).** iOS Safari drops the click if the hover it emulates makes something appear. The visits log widget does this: it shows the profile link while a visit is hovered. The plugin now recognises taps from `touchend`; the click handler is only a fallback. The stylesheet always shows the profile link on touch devices, because handled taps no longer emulate a hover. When the page is busy, iOS sends a `touchend` that can't be cancelled; the plugin then handles the tap and ignores the click that may follow.
7. **Real-time refresh (0.1.2).** Each refresh replaces all visits, even unchanged ones, which closed the tooltip and made the next tap count as a first tap. The plugin now opens the tooltip again on the new copy of the element.

## Test page

`test/index.html` copies the tooltip setup of the visits log, real-time widget and a dashboard widget from Matomo 6.0.1, with Matomo's own jQuery and jQuery UI.

1. `test/setup.sh` downloads the libraries into `test/vendor/` (ignored by git).
2. Serve the project folder, e.g. `python3 -m http.server 8000`, and open `http://localhost:8000/test/`.
3. Tap through it in Safari on the iOS Simulator or an iPhone. `?test` runs scripted touch checks and prints the results in the log; `?refresh=3000` refreshes the real-time widget every 3 seconds; `?old=0.1.1` loads `test/vendor/touchTooltips-0.1.1.js` (a copy of that version, ignored by git) for comparison.

## Test in Matomo

1. Copy the folder to `plugins/TouchTooltips/` of a Matomo install (or unpack the zip from `scripts/build.sh`).
2. `./console plugin:activate TouchTooltips`, then `./console core:clear-caches`.
3. On iPhone Safari, in the visits log, visitor profile and real-time widget:
   - Tapping a link once shows the tooltip without navigating. Tapping it again navigates.
   - Tapping an icon (device, browser, event) shows its details.
   - Tapping elsewhere closes the tooltip.
   - Buttons with a title elsewhere (dashboard widget header, report export) still work with one tap.
   - With a mouse on desktop, everything works as before.
   - With VoiceOver on, a double-tap activates a link straight away.
4. If something fails, debug with Safari Web Inspector (iPhone connected to a Mac) and fix `touchTooltips.js`.

## Release

One-time setup:

1. Author email in `plugin.json` (done).
2. `git init`, commit, and push to a public GitHub repository. Its name is `Matomo-TouchTooltips` (GitHub turns the space in "Matomo TouchTooltips" into a hyphen): `https://github.com/MoritzGlantz/Matomo-TouchTooltips`.
3. Optionally add screenshots (`screenshots/*.png`) for the Marketplace.
4. Add a webhook to the GitHub repository: payload URL `https://plugins.matomo.org/postreceive-hook`, push events only (done). The Marketplace publishes each tag pushed after that; Matomo reviews the plugin first. See https://developer.matomo.org/guides/distributing-your-plugin.

For each release:

1. Raise `version` in `plugin.json` and add an entry to `CHANGELOG.md`.
2. Commit, then tag with the same version and push: `git tag 0.1.0 && git push origin main 0.1.0`.
3. The GitHub workflow checks that the tag matches `plugin.json`, builds the zip and creates a GitHub release. The Marketplace picks up the tag.

For your own Matomo without the Marketplace: run `scripts/build.sh`, upload the zip under *Administration → Plugins → Upload a plugin* (needs `enable_plugin_upload = 1` in `config.ini.php`), or unpack it into `plugins/` on the server.
