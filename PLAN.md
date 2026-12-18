# Plan: TouchTooltips plugin for Matomo 5

Tap to show tooltips on touch devices. The first tap shows the tooltip, a second tap runs the link or action, and tapping elsewhere closes it. Mouse and keyboard behaviour stays the same.

The first version of the code was tested in headless Chrome with touch emulation. The fixes below have not been tested yet, and nothing has been tested in real iOS Safari or in Matomo itself.

## Files

| File | Purpose |
| --- | --- |
| `plugin.json` | Plugin metadata. Fill in `authors`, `homepage` and `support` before the first release. |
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
3. **Scope.** Matomo attaches the jQuery UI tooltip to every dashboard widget (`Widget.vue`, `v-tooltips`). The plugin now only handles the Live plugin's tooltip hosts: `#visitsLive` and any host whose `items` option includes `.visitorLogIconWithDetails` (set by `initializeVisitorActions()` and the real-time widget).
4. **Stale state.** A second tap only runs the action while the tooltip is actually open.

## Test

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

1. Fill in the placeholders in `plugin.json`.
2. `git init`, commit, and push to a public GitHub repository. The Matomo convention is to name it `plugin-TouchTooltips`.
3. Optionally add screenshots (`screenshots/*.png`) for the Marketplace.
4. Submit the repository on the Matomo Marketplace developer page (https://plugins.matomo.org/developer). It adds a webhook and publishes new versions from tags.

For each release:

1. Raise `version` in `plugin.json` and add an entry to `CHANGELOG.md`.
2. Commit, then tag with the same version and push: `git tag 0.1.0 && git push origin main 0.1.0`.
3. The GitHub workflow checks that the tag matches `plugin.json`, builds the zip and creates a GitHub release. The Marketplace picks up the tag.

For your own Matomo without the Marketplace: run `scripts/build.sh`, upload the zip under *Administration → Plugins → Upload a plugin* (needs `enable_plugin_upload = 1` in `config.ini.php`), or unpack it into `plugins/` on the server.
