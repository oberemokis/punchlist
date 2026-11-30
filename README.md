# Punchlist

A browser extension for UI review in Chrome, Edge, Arc, Firefox and Safari on macOS, also available as a userscript for Tampermonkey. Pick elements on a live page, comment on them, and get one Markdown prompt that tells Claude Code exactly where each element lives (component chain, selector, test id, position) and what to change. Everything stays in the browser: there is no backend and no network request.

Status: working. There is no store listing yet: install the userscript from a release, or load a local build of the extension (below).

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

The same overlay as one userscript. It has no toolbar icon and no options page; templates are edited in the panel. Comments and templates live in the manager's storage.

1. Install Tampermonkey (or Violentmonkey). In Chrome and Edge, also turn on "Allow User Scripts" for it on its extension details page if the manager asks.
2. Open the latest file: <https://github.com/oberemokis/punchlist/releases/latest/download/punchlist.user.js> and press "Install". The manager updates it by itself when a new release appears.
3. The script runs nowhere until you name sites: in Tampermonkey open the script, then Settings, "User matches", and add the pages you review, for example `https://staging.example.com/*`. The manager keeps them across updates.

To build it yourself with sites baked in: `PUNCHLIST_MATCH='https://staging.example.com/*' bun run build:userscript` (comma-separated patterns; `*`, `<all_urls>` and `https://*/*` are refused), then open `packages/extension/.output/userscript/punchlist.user.js`. Without `PUNCHLIST_MATCH` the file carries a placeholder site.

To publish a release, tag a commit of `main` with a dotted number and push the tag: `git tag v1.2.3 && git push origin v1.2.3` (tags like `v1.2.3-rc1` are refused). The workflow builds the file and attaches it to a release.

## Use

1. Open the page you review and click the Punchlist icon (userscript: the manager's menu entry, or Alt+P). On a page without comments, picking starts right away; otherwise press "Select" in the bottom bar (or Alt+P).
2. Click an element, or hold Shift and click several, then release Shift (or press "Done"). Write what to change and save. "Cancel" or Esc leaves picking.
3. Saved comments stay on the page as numbered markers, each in its own color; click a marker to edit its comment. A deleted comment can be restored for a few seconds.
4. "List" shows all comments of the page. "Copy" puts the prompt of all comments (or of the checked ones) on the clipboard at once, made with the template you chose.
5. Paste the prompt into Claude Code. The form also previews and copies the prompt of the comment you are writing.

Prompt templates are written in the panel: "Template" in the bottom bar opens the editor, where "Use" picks the template that "Copy" applies. The extension also has an options page with the same editor (right-click the icon, "Options").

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
bun run build:userscript # packages/extension/.output/userscript/punchlist.user.js
```

To load a build by hand, follow the steps in [Install](#install). The generated Safari Xcode project is not committed.

On macOS 27, Firefox started from a terminal cannot read `~/Library/Application Support/Firefox` and exits with "Could not find profile folder". `vitest.config.ts` points the Firefox it launches at `node_modules/.cache/firefox-app-data` instead.
