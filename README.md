# Punchlist

A browser extension for UI review in Chrome, Edge, Arc, Firefox and Safari on macOS. Pick elements on a live page, comment on them, and get one prompt that tells Claude Code exactly where each element lives (component chain, selector, test id, position) and what to change.

Status: skeleton. Nothing works yet beyond an empty options page.

- What it does: [docs/product.md](docs/product.md)
- How it is built: [docs/architecture.md](docs/architecture.md)
- Why: [docs/decisions.md](docs/decisions.md)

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
