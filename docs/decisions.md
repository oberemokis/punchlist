# Decisions

Accepted decisions with their reasons and the alternatives that lost. Reversing one needs the user's agreement and a new entry that supersedes it. Open questions are at the end.

## D1. A browser extension instead of an in-app mode

Date: 2026-11-26.

The first brief asked for a "developer mode" built into each app: a role-gated overlay in the production bundle, state in the app's `localStorage`, comment dialogs from the app's design system.

Accepted: a standalone browser extension (Chromium at first; D12 extends it to Firefox and Safari).

- One tool for every project instead of one integration per app.
- Nothing ships to production users: no extra bundle, no role checks in the client, no `__VUE_PROD_DEVTOOLS__` enabled for everyone.
- The comment form was to live in the side panel, outside the page, so that the app's modal focus traps, `inert` and z-index would not fight it. Superseded by D13: the form lives in the page overlay.
- Storage belongs to the extension and survives the app clearing its own storage on logout.
- Screenshots become possible (`captureVisibleTab`).

Costs accepted:

- Component names need a script in the page's MAIN world (see architecture) and, in production builds, cooperation from the target app (D6).
- The extension cannot reuse the app's design system.
- Site-specific knowledge (project name, breadcrumbs, junk class patterns) moves into site settings.
- Distribution and updates are the extension's problem, not the app's deploy.

## D2. Chromium only for the first release

Date: 2026-11-26. Superseded by D12 on the same day.

Chrome, Edge and Arc share Manifest V3 and `chrome.sidePanel`. Firefox uses `sidebar_action` and differs in permissions and MAIN-world injection; Safari needs an Xcode wrapper. `core` stays platform-free so that adding Firefox later touches only `extension`.

## D3. WXT on Vite for the extension build

Date: 2026-11-26.

Content scripts must be classic single-file scripts, while Vite's multi-entry build produces shared ES chunks. WXT solves this, generates the manifest per browser, types the extension APIs and runs a dev browser with reload. Alternatives: a hand-written Vite config with a manifest (rebuilding what WXT does), CRXJS (smaller community). Verified on 2026-11-26: WXT 0.21.5 builds the skeleton on Vite 8.3.8.

## D4. Plain TypeScript, no Effect

Date: 2026-11-26.

The template repository uses Effect 4. Here the logic is small, synchronous and DOM-bound, and the extension contexts are short-lived; Effect would add bundle weight to every page the overlay is injected into and a learning cost for contributors. Measured on 2026-11-26 with Effect 4.1.5 and `bun build --minify`: a generator with `runSync` and error recovery costs 99 KB minified (34 KB gzip); adding `Schema` for one four-field struct raises it to 374 KB (119 KB gzip). State that needs structure is a state machine in `core`: a discriminated union and a pure `transition(state, event)`. Expected failures are discriminated-union results in `core`; stored data and messages are parsed by hand-written guards. The lint config rejects imports of `effect`, `zod` and `valibot`.

## D5. Overlay in plain DOM, side panel and options in Vue

Date: 2026-11-26. The side panel part is superseded by D13 and the Vue part by D15.

The overlay runs inside arbitrary pages, often many times a day, and must not clash with the page's own framework or styles: plain DOM in a shadow root keeps it small and isolated. The side panel and the options page are ordinary extension pages with forms and lists, where Vue 3.5 (the team's stack) pays off.

## D6. Component names: `data-component` first, framework internals second

Date: 2026-11-26.

In development builds Vue and React expose component names on DOM nodes. In production Vue needs `__VUE_PROD_DEVTOOLS__` and React needs `keepNames`, which enable internals or grow the bundle for every user. `@punchlist/vite-plugin` stamps `data-component` on component roots only in builds where it is enabled (staging), and the extension reads it first. Framework internals stay as a fallback for dev servers.

## D7. Toolchain copied from the template, with one exception

Date: 2026-11-26. The exception is gone with D15: no Vue, so `packages/extension` type-checks with TypeScript 7.0.2 through `tsc` like the other packages.

Bun 1.3.5, TypeScript 7.0.2 for type checking, oxlint and oxfmt, Vitest 5, a version catalog in the root `package.json`, lint-enforced package boundaries, `bun run check` as the single gate. Exception: `packages/extension` type-checks with TypeScript 6.0.3 through `vue-tsc`, because `vue-tsc` 3.3.14 needs the JavaScript compiler API that TypeScript 7 does not ship (confirmed 2026-11-26: `ERR_PACKAGE_PATH_NOT_EXPORTED` for `typescript/lib/tsc`). Revisit when `vue-tsc` supports TypeScript 7.

## D8. Keyboard commands

Date: 2026-11-26. Provisional.

The first brief used `Cmd/Ctrl+Shift+D` and `Cmd/Ctrl+Shift+S`. Both are taken by browsers (bookmark all tabs in Chrome, Reading List in Safari, screenshots in Firefox) and some of them cannot be overridden by a page or an extension. Proposed defaults through the commands API: `Alt+Shift+P` to toggle Punchlist and `Alt+Shift+S` to start or cancel picking. Users can rebind both in Chromium and Firefox; Safari does not allow rebinding (D12), so the defaults must be free there. Must be checked on Chrome, Edge and Arc on macOS and Windows, on Firefox on macOS and Windows, and on Safari on macOS before release.

## D9. The prompt does not ask to deploy

Date: 2026-11-26.

The first brief ended the prompt with "run the tests and deploy according to CLAUDE.md". Every collected prompt would then ask an agent to ship changes. The template stops at running the tests; deploying stays a human decision.

## D10. Redaction is part of the product, not an afterthought

Date: 2026-11-26.

The first brief asked for full URLs with parameters and visible text on production pages, while also forbidding passwords and tokens. Both cannot hold without filtering: URLs carry tokens and codes, table cells carry customer names and phones. `core/redact` filters URLs, text and form fields before anything reaches storage or the prompt (P-RED).

## D11. Local repository, no license yet

Date: 2026-11-26.

The repository lives only on the developer's machine. Hosting (GitHub or the studio's GitLab) and the license are decided when it gets a remote.

## D12. Chromium, Firefox and Safari from the first release

Date: 2026-11-26. Supersedes D2.

The first release targets Chrome, Edge and Arc, Firefox on desktop and Safari on macOS. Mobile browsers stay out. One WXT codebase builds a Manifest V3 extension per browser; `core` was already platform-free, so the differences stay in `extension`.

What differs, from MDN browser-compat-data (data of 2026-11-25):

- Side panel: `chrome.sidePanel` exists only in Chromium, Firefox has `sidebar_action` with another API, Safari has neither. Hence D13.
- MAIN-world injection through `scripting.executeScript`: Chrome 95, Firefox 128, Safari 15.4. Persistent registration with `world`: Chrome 102, Firefox 128, Safari 16.4.
- `optional_host_permissions`: Chrome 102, Firefox 128, Safari 15.5. In Safari the user also manages site access in Safari's own settings, and `permissions.request` prompts only for specific origin patterns.
- `tabs.captureVisibleTab` under `activeTab`: Firefox 126 and later; Safari returns JPEG by default.
- Background: a service worker in Chromium and Safari, a non-persistent background script in Firefox. WXT emits the right manifest key; the code must not rely on globals that exist only in a service worker.
- Keyboard commands: Safari does not let the user rebind them (P-ACT-2).
- Safari ships only inside a macOS app: the build is wrapped with `xcrun safari-web-extension-converter` and built in Xcode. Unsigned local builds need "Allow unsigned extensions" in Safari's Develop menu.
- Playwright loads extensions only in Chromium. Firefox and Safari are checked by hand until an automated path exists.

Minimum versions: Firefox 140, the first version that reads `data_collection_permissions`, which addons.mozilla.org requires of every new extension since 2025-11-03; the APIs above need only 128. Checked 2026-11-26: Firefox 161 is current and the 128 and 140 ESR lines have ended, so 140 excludes no supported Firefox. Safari is pinned during the first Safari build; 18 is the working assumption, the lowest version with `commands.onCommand` passing the tab and `world` in manifest content scripts.

Costs accepted: three builds and three manual passes before every release, a macOS app wrapper for Safari, and browser checks for every new extension API.

## D13. The form, the item list and the prompt live in the page overlay

Date: 2026-11-26. Supersedes the side panel bullet of D1 and the side panel part of D5.

Safari has no sidebar and Firefox's differs from Chromium's, so a side panel would mean two interfaces. The comment form, the item list and the prompt move into a panel inside the overlay's shadow root, the same in every browser. The options page stays an extension page.

Costs accepted, each to be handled in the overlay and verified on a real page:

- The app's modal dialogs: `<dialog>.showModal()` puts the app dialog in the top layer and makes everything outside it inert, including the overlay. Focus-trap libraries pull focus back into their dialog.
- Stacking and styles: z-index wars and page CSP; overlay styles go through constructable stylesheets.
- Privacy: keyboard and focus events from the overlay are retargeted to its host but still reach the page's listeners, so the page can observe what the reviewer types into the form.
- Clipboard: "Copy" runs in the content script, where `navigator.clipboard` depends on the page's focus and Permissions-Policy.
- Storage: the side panel was the writer of items; the background takes that role (see architecture).

## D14. The panel is a native modal `<dialog>`

Date: 2026-11-26. Resolves the D13 cost of app modal dialogs.

The panel is a `<dialog>` inside the overlay's shadow root, opened with `showModal()` (Chrome 37, Firefox 98, Safari 15.4). By the HTML standard (§6.3.1), while a modal dialog is open the document is blocked and everything except the topmost modal dialog and its flat-tree descendants is inert. Our dialog, opened last, becomes the topmost one: it sits above an app dialog opened earlier, and the app dialog with its focus trap goes inert, so the trap cannot move focus to nodes the user can no longer reach.

Alternatives that lost:

- A popover or a high z-index: stays inert under an app modal, so the form cannot be typed into while the app's dialog is open.
- A component-library dialog (Reka UI's `Dialog` in Vue): a positioned `div`, not the top layer, so it is inert under an app modal too; its modal mode sets `aria-hidden` on page nodes, its overlay locks scrolling through `document.body.style`, it teleports to `body` by default, and its outside-click detection listens on `document`, where clicks inside a shadow root are retargeted to the host.

Costs accepted:

- The page cannot be used while the panel is open. Picking happens with the panel closed; after a pick the panel reopens with the form.
- A modal dialog the app opens after ours goes above it.
- Escape fires `cancel`; the panel must not lose a draft on it.
- Focus traps of app dialogs are checked by hand in Firefox and Safari.

## D15. Every UI is plain DOM, without a framework

Date: 2026-11-26. Supersedes the Vue part of D5.

The overlay, the panel and the options page are written with the DOM API in TypeScript. The panel holds one form, a list of items and a block of text, which needs no rendering library: state is a discriminated union in `core` with a pure `transition(state, event)`, the content script derives the DOM from it, updates list rows by item id, reads form values on save and sets text through `textContent`. The options page is a plain HTML form.

Alternatives measured on 2026-11-26 (a keyed list with a click handler, `bun build --minify`):

- Vue 3.5: about 62 KB minified in our build, and `vue-tsc` keeps the extension on TypeScript 6 (D7).
- Svelte 5.59.2: 66 KB minified, 25 KB gzip; `svelte-check` 4.7.8 accepts TypeScript up to 6.
- Preact 11.2.0: 13 KB minified, 5.8 KB gzip; with `@preact/signals` 21 KB, 8.5 KB gzip.
- lit-html 3.3.3: 18 KB, 7.0 KB gzip. uhtml 5.0.9: 15 KB, 6.5 KB gzip.
- Reka UI 2.11.0 on top of Vue: portal and dialog components that assume `document.body` (D14).

Each of them is code injected into every reviewed page and another layer between the panel and `<dialog>`, focus and the shadow root, where the hard problems are. Without them the extension type-checks with TypeScript 7 like the other packages.

The lint config rejects imports of UI frameworks and component libraries in `core` and `extension`, and the HTML sinks `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `setHTMLUnsafe` and `createContextualFragment`, so that page data never becomes markup.

Revisit if the panel grows into several screens, drag-and-drop sorting or rich text editing; Preact is the first candidate then.

## D16. No runtime dependencies beyond WXT and `core`

Date: 2026-11-26.

The extension ships only its own code, `@punchlist/core` and what WXT injects. The unique selector, the component chain reader, messaging, storage access with migrations, the prompt template with `Intl.PluralRules`, redaction and screenshot cropping (`captureVisibleTab` and `OffscreenCanvas`) are written here. Libraries that were checked are references, not dependencies: `@medv/finder` reads the global `document` and `Node`, uses a time budget and throws, and ignores shadow roots; `bippy` reads React only and must load before React; Handlebars compiles templates with `new Function`, which extension pages forbid.

A new runtime dependency needs a decision entry with its measured cost in the content script, its behavior in a shadow root and an isolated world, and a check in all three browsers. Development dependencies (test runners, linters, `web-ext`) are not restricted by this entry.

## D17. Testing in five layers, live in development

Date: 2026-11-26.

Each layer proves what the cheaper one below it cannot:

1. Logic in `core` (selector, description, redaction, geometry, prompt template, the state machine): Vitest on happy-dom, with property tests on `fast-check` where an invariant holds for every input, for example that the selector of an element matches exactly that element and nothing else.
2. Rendering of the overlay and the panel from state: Vitest on happy-dom. Rows are updated by item id, a draft survives a re-render, page text goes through `textContent`.
3. Our DOM code in real engines: Vitest browser mode in Chromium, Firefox and WebKit for what happy-dom does not implement or implements differently: CSS selector parsing with escapes, `<dialog>` and `showModal()`, the top layer, `inert`, focus, `Escape` and the `cancel` event, shadow DOM and constructable stylesheets, layout. It runs our module on a test page, not the extension. WebKit is Safari's engine, not Safari.
4. The whole extension: Playwright with the built extension in Playwright's Chromium, on fixture pages from `@punchlist/testing`: enable, pick, comment, save, the prompt, persistence across reload. The first test is a fixture page with an open modal dialog and a focus trap, the main risk of D14.
5. Real browsers by hand, against a checklist (product.md, Acceptance): toolbar icon and keyboard commands, permission prompts, Safari, Edge, Arc, before a release and after a change to an API that differs between browsers.

Constraints found on 2026-11-26:

- Playwright loads unpacked extensions only into its own Chromium; branded Chrome removed the switch that allows it. Edge and Arc are checked by hand.
- Playwright cannot click the toolbar icon or press a browser command, so `activeTab` is never granted in a test. A separate test build adds `host_permissions` for `http://localhost/*` only and lets a test enable Punchlist through a message; the gesture path stays in the manual checklist. Left in a release build, that message handler would let a page or another extension turn Punchlist on without a gesture, so it is compiled out by a build-time constant. A release check, added in the same change as the test build, runs on the `build` and `zip` output of every browser and fails if the manifest carries the localhost permission or the code contains the handler.

Work happens live: `bun run dev` and `bun run dev:firefox` start the browser with the extension and reload it on change, Vitest runs in watch mode, and `playwright test --ui` or `--headed` shows end-to-end tests as they run, with traces for failures. Safari has no reload: rebuild, then run the wrapper app from Xcode. An agent can also drive a development build loaded into the user's Chrome through the browse extension: open fixture pages, click, read the panel DOM and take screenshots.

Tools are added when the first test needs them: `fast-check` with the first `core` test, Vitest browser mode with the selector (happy-dom could not parse its escaped output), `@playwright/test` and `web-ext` (`web-ext lint` for the Firefox build) with the first build that does something on a page.

## D18. A userscript build as a second way to install

Date: 2026-11-30.

The same overlay is also built as one readable userscript file for Tampermonkey, Violentmonkey and Userscripts. It exists for people who should get Punchlist without a store account, a store review or a developer-mode unpacked folder, and who update it by the manager's own check of an address.

- It is a build target of `packages/extension`, not a package: `bun run build:userscript` (Vite in library mode, one IIFE, not minified so the installer can read it). It adds no runtime dependency and no new package boundary; D16 is unchanged.
- The overlay, the panel and `core` are shared. Only the ports differ (`src/userscript/gm-ports.ts`): items and templates live in the manager's per-script storage (`GM_getValue`, `GM_setValue`, `GM_addValueChangeListener`), the clipboard goes through `GM_setClipboard` with the page's clipboard as a fallback, and the page script itself runs the extension's writer (`carryOut`, which picks `applyRequest` for items or the template writer) because there is no background. Writes of one tab go through a queue, and inside one origin they also take a Web Lock when the page has one (secure contexts only, and the wait is limited because a page can hold a lock of any name); the manager offers no lock across origins, so two tabs of different sites saving in the same instant can lose one write.
- Page access is decided by the metadata block, not by `activeTab`. `PUNCHLIST_MATCH` (comma-separated match patterns) lists the sites at build time. Without it the file carries a placeholder site, `https://punchlist.invalid/*` (a reserved name that never resolves), so the script runs nowhere until its user adds sites in the manager (Tampermonkey: the script's Settings, User matches; the manager keeps them across updates). The build refuses patterns that cover every site, which keeps the rule of no broad host access (docs/architecture.md, Permissions) true for this target too.
- Distribution is one published file. A workflow (`.github/workflows/userscript-release.yml`) builds it when a tag such as `v1.2.3` is pushed and attaches `punchlist.user.js` to a GitHub release, with the version taken from the tag (`PUNCHLIST_VERSION`, which replaces the version of `packages/extension/package.json`) and the placeholder site, so no one's staging sites reach a public build. `PUNCHLIST_UPDATE_URL`, if set, must be an https address; it becomes `@downloadURL` and `@updateURL`, and the release build points it at `releases/latest/download/punchlist.user.js`, so the manager installs newer versions on its own. The workflow runs the lint, the type checks and the unit tests before it publishes, and pins its actions to commit hashes.
- What a userscript does not have: the toolbar icon, the extension commands API, the options page (its templates are edited in the panel instead, by the same writer as the extension's background), per-site permission prompts and the isolation of an extension content script from the page. Punchlist starts off on every load; it is turned on from the manager's menu or with Alt+P, which picks right away. While it is off, Alt+P is taken from the page except in text fields and inside the overlay. `@match` patterns must name sites: `*`, `<all_urls>`, `https://*/*`, `*.com` and similar are refused at build time. The manager's clipboard call cannot report failure on every manager, so a refused copy may show as done.
- Trust: updating a userscript means downloading code from the published address. That is acceptable for a team that controls the address and not a replacement for the store builds for the public; the extension builds keep "no remote code".

Costs accepted: a fourth build to keep working, a second storage adapter to keep in step with the first, and a manual pass in Tampermonkey on Chrome and Firefox before a release. Not checked yet: Safari with Userscripts and Violentmonkey.

## Open questions

- Copying the prompt from the overlay when the page blocks the clipboard: a background or offscreen path per browser (D13).
- How the content script addresses an element for the MAIN-world reader without leaking a guessable id to the page.
- Default keys (D8) on every target browser and system, including Safari where they cannot be rebound.
- Screenshots: copy to clipboard one at a time, save as files with paths in the prompt (needs `downloads`), or keep them out of the first release.
- Prompt language: Russian template only, or a setting.
- A context menu entry as a third activation gesture; it needs the `contextMenus` permission.
- Shadow root mode of the overlay: `open` or `closed`, and what the page can read of the panel either way.
- iframes and shadow roots of target pages: `all_frames` injection and piercing open shadow roots, with selectors that describe the path.
- Minimum Safari version and Safari distribution: unsigned local builds, Developer ID, TestFlight or the App Store (D12).
- Automated end-to-end tests of the whole extension in Firefox and Safari (D12, D17); our DOM module already runs in Firefox and WebKit through Vitest browser mode.
- Distribution inside the team: unpacked builds, unlisted store listings (Chrome Web Store, addons.mozilla.org, which signs every Firefox build), the userscript build (D18) or managed policy.
- Hosting and license (D11).
