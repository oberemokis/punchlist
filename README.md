# Punchlist

A browser extension for UI review in Chrome, Edge, Arc, Firefox and Safari on macOS. Pick elements on a live page, comment on them, and get one prompt that tells Claude Code exactly where each element lives (component chain, selector, test id, position) and what to change.

Status: working. There is no store listing yet, so it is installed from a local build (below).

- What it does: [docs/product.md](docs/product.md)
- How it is built: [docs/architecture.md](docs/architecture.md)
- Why: [docs/decisions.md](docs/decisions.md)

## Install

Build once, then load the result into the browser. You need [Bun](https://bun.sh) 1.3.5 or newer.

```sh
git clone https://github.com/oberemokis/punchlist.git
cd punchlist
bun install
```

### Chrome, Edge, Arc

1. `bun run build`
2. Open `chrome://extensions` (`edge://extensions` in Edge), turn on "Developer mode".
3. Click "Load unpacked" and choose `packages/extension/.output/chrome-mv3`.
4. Pin the Punchlist icon to the toolbar.

After a new build, press "Reload" on the extension card and reload the page you review.

### Firefox (140 or newer)

1. `bun run build:firefox`
2. Open `about:debugging#/runtime/this-firefox`, click "Load Temporary Add-on" and choose `manifest.json` in `packages/extension/.output/firefox-mv3`.

A temporary add-on is removed when Firefox quits. A permanent install needs a signed build (for example an unlisted listing on addons.mozilla.org).

### Safari (macOS)

1. `bun run build:safari`
2. `xcrun safari-web-extension-converter packages/extension/.output/safari-mv3 --macos-only` and run the generated app from Xcode.
3. In Safari, turn on the Develop menu (Settings, Advanced), choose "Allow Unsigned Extensions", then enable Punchlist in Settings, Extensions and allow it on the sites you review.

### Tampermonkey (any browser, no store)

The same overlay as one userscript, for the sites you list. It has no toolbar icon and uses the standard prompt template only.

1. Install Tampermonkey (or Violentmonkey).
2. `PUNCHLIST_MATCH='https://staging.example.com/*' bun run build:userscript` (comma-separated patterns; `*`, `<all_urls>` and `https://*/*` are refused). Optionally set `PUNCHLIST_UPDATE_URL` to the https address where you publish the file so the manager can update it, and raise `version` in `packages/extension/package.json` for each release.
3. In Tampermonkey create a new script and paste the contents of `packages/extension/.output/userscript/punchlist.user.js`, or open that file in the browser if the manager is allowed to read local files.

## Use

1. Open the page you review and click the Punchlist icon (userscript: the manager's menu entry, or Alt+P). On a page without comments, picking starts right away.
2. Click an element, or hold Shift and click several, then release Shift (or press "Done"). Write what to change and save.
3. Saved comments stay on the page as numbered markers. "List" shows them all.
4. Copy the prompt from the list ("Copy all" or the checked ones) and paste it into Claude Code.

## Development

```sh
bun install          # also generates WXT types
bun x playwright install chromium firefox webkit  # engines for browser-mode tests
bun run check        # lint, format check, type check, tests
bun run test:unit    # tests on happy-dom only
bun run test:browser # tests in Chromium, Firefox and WebKit only
bun run dev          # Chromium with the extension loaded and hot reload
bun run dev:firefox  # the same in Firefox
bun run build        # packages/extension/.output/chrome-mv3
bun run build:firefox # packages/extension/.output/firefox-mv3
bun run build:safari # packages/extension/.output/safari-mv3
```

To load a build by hand:

- Chrome, Edge, Arc: open `chrome://extensions` (`edge://extensions` in Edge), enable developer mode and load `packages/extension/.output/chrome-mv3` as an unpacked extension.
- Firefox: open `about:debugging#/runtime/this-firefox`, choose "Load Temporary Add-on" and pick `manifest.json` in `packages/extension/.output/firefox-mv3`.
- Safari: wrap the build with `xcrun safari-web-extension-converter packages/extension/.output/safari-mv3 --macos-only`, run the generated app from Xcode, then enable the extension in Safari settings (unsigned extensions need "Allow unsigned extensions" in the Develop menu). The generated Xcode project is not committed.

On macOS 27, Firefox started from a terminal cannot read `~/Library/Application Support/Firefox` and exits with "Could not find profile folder". `vitest.config.ts` points the Firefox it launches at `node_modules/.cache/firefox-app-data` instead.
