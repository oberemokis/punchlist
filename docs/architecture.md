# Architecture

How Punchlist is built. What it does is in [product.md](product.md), the reasons behind each choice in [decisions.md](decisions.md).

## Execution contexts

A Manifest V3 extension runs in several isolated JavaScript contexts. Each one owns a clear part of the product, and they talk only through messages and storage. The same contexts exist in Chromium, Firefox and Safari (D12); the code uses WXT's `browser` namespace, never `chrome` directly.

```text
 ┌─────────────────── target page (tab) ───────────────────┐
 │                                                         │
 │  MAIN world                      isolated world         │
 │  ┌──────────────┐   window      ┌────────────────────┐  │
 │  │ component    │◄─────────────►│ content script     │  │
 │  │ reader       │   messages    │ overlay, picking,  │  │
 │  └──────────────┘   untrusted   │ markers, panel:    │  │
 │                                 │ form, list, prompt │  │
 │                                 └─────────┬──────────┘  │
 └───────────────────────────────────────────┼─────────────┘
                                             │ runtime messages
                      ┌──────────────────────▼───────────┐
                      │ background                       │
                      │ injection, commands, items,      │
                      │ permissions, screenshots         │
                      └──────────────────────┬───────────┘
                                             │
                                    ┌────────▼───────────┐
                                    │ options page       │
                                    │ site settings      │
                                    └────────────────────┘
   all extension contexts except the MAIN world share storage.local
```

### Background

- A service worker in Chromium and Safari, a non-persistent background script in Firefox. The code uses only what both provide: no `self.registration`, no `clients`, no DOM.
- Toggles Punchlist on the current tab from the toolbar icon and handles the keyboard commands.
- Injects the content script and the MAIN-world reader into the active tab on a user gesture (`activeTab` + `scripting`), and registers them persistently for origins the user allowed (optional host permissions).
- Owns the items: it is the only writer of `punchlist:items` and of screenshots, and applies what the content script asks for.
- Captures the visible tab for screenshots and hands the image to the content script for cropping.
- Holds no state in memory. Every browser stops an idle background at any time; anything that must survive is in extension storage, and every handler starts from what storage says.

### Content script (isolated world)

- Renders the overlay inside a closed shadow root attached to one built-in `div` marked `data-punchlist`: the bar, the hover outline and label, the brush trail, the marquee, outlines and numbered badges. Plain DOM, no framework, so it costs nothing on pages it never touches and cannot clash with the page's framework.
- Renders the panel in the same shadow root as a native `<dialog>` opened with `showModal()` (D14): the comment form, the item list for the current page and for everything, the prompt with "Copy" and "Clear", and the "not found on page" state (D13). It updates when storage changes.
- The panel enters the top layer above any app dialog opened before it. WebKit does not make an earlier modal dialog inert, so while the panel is open the content script also stops focus events entering Punchlist in the capture phase on `window`. Earlier window capture listeners can still observe them. Picking happens with the panel closed; when a pick ends the panel opens again with the form. Escape closes the panel through the dialog's `cancel` event, which must not drop a draft comment. Styles go through constructable stylesheets so the page CSP does not block them. Each of these is verified in a real browser.
- Overlay and panel are plain DOM with no framework or component library (D15). Their state is a discriminated union in `core` changed only by a pure `transition(state, event)`; the content script renders from the state, updates the item list by item id, dispatches `form:input` on every input event of the comment field without re-rendering the field, and sets page-derived text only through `textContent`. Lint rejects `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `setHTMLUnsafe` and `createContextualFragment` in `core` and `extension`.
- Treats the panel as visible to the page: key events reach the page's capture-phase listeners, so nothing secret is shown or typed there.
- Owns picking: capture-phase listeners on `window`, the drag threshold, brush and marquee. Geometry and the choice of elements come from `core`.
- Describes picked elements with `core` (text, selector, redaction, geometry) and asks the MAIN-world reader for component chains.
- Tracks markers: `ResizeObserver`, `MutationObserver` filtered to ignore the overlay host, scroll and resize listeners, `transitionend`, a one-second tick, all coalesced into at most one layout pass per animation frame.
- Can be injected twice into the same page (a second gesture, an extension reload). It detects an existing instance by a marker on the host element and either reuses it or tears it down first.

### MAIN-world reader

- Runs in the page's own JavaScript world, the only place where `__vueParentComponent` and `__reactFiber$…` are visible: properties the page sets on DOM nodes do not cross into the isolated world.
- Does one thing: given an element reference, return its component chain. It reads; it never changes the page.
- Messages between the reader and the content script travel through the page's window, so the page can read and forge them. The content script validates every reply against the request it sent (request id, shape, size limits) and treats the content as untrusted text. Nothing sensitive is ever sent to the MAIN world.
- How the content script points the reader at an element without exposing ids the page could guess is an open detail; the current plan is a short-lived attribute with a random value on the target element, removed right after the reply.

### Options page

- A plain HTML form with TypeScript, no framework (D15), built by WXT.
- Edits named custom prompt templates. The content script reads them for the prompt preview. The options page writes them itself, serialized by a Web Lock across its tabs. The overlay's template editor sends `template:save` and `template:delete`, and the background writes them under the same lock name, comparing the version the editor opened inside the lock.
- Edits site settings and the list of always-allowed origins. In Safari it also explains that site access is managed in Safari's settings.
- Never reads a target page directly; it goes through the background and storage.

## Packages

| Package | Contents | Notes |
| --- | --- | --- |
| `@punchlist/core` | `describe` (tag, text, fallbacks), `selector` (unique selector, state and generated token filters), `components` (chain normalization and wrapper filtering, independent of the source), `redact` (URL, text patterns, form fields), `geometry` (threshold, brush hit list, marquee containment and outermost filter, limit), `prompt` (template rendering, Russian plurals through `Intl.PluralRules`), `schema` (stored state, messages, version, migrations, guards), `state` (overlay and panel state machine: states, events, pure `transition`), `page-key` | Pure. Takes DOM nodes and plain data as arguments, resolves `window` and `document` through `ownerDocument`. Covered by tests on happy-dom. |
| `@punchlist/extension` | `src/entrypoints/background.ts`, `content/` (overlay and panel), `main-world.ts` (reader), `options/`; `src/lib/` for messaging and storage adapters over `core` | The only package with a build step; one build per browser. |
| `@punchlist/vite-plugin` | Transform hook that adds `data-component` to component roots of Vue SFCs (React later) when enabled | Ships into target apps; depends on nothing of ours. |
| `@punchlist/testing` | Fixture pages: table with sticky header, list with generated ids and state classes, modal with a focus trap, nested components with Vue and React markers | Test-only. |

The dependency direction is enforced by lint rules (see `AGENTS.md`).

## Data model

```ts
// Sketch; the authoritative types and their guards live in core: stored-items.ts, item.ts,
// element-record.ts and stored-sites.ts.
interface StoredItems {
  version: 1;
  items: Record<PageKey, Item[]>;
}

interface StoredSites {
  version: 1;
  sites: Record<Origin, SiteSettings>;
}

interface Item {
  id: string;
  number: number;              // shown on the badge, stable within a page
  comment: string;
  createdAt: string;           // ISO time, set by the extension, not core
  elements: ElementRecord[];   // one or more, see P-PICK-4
}

interface ElementRecord {
  url: string;                 // redacted
  pageTitle: string;
  breadcrumbs: string[];
  tag: string;
  text: string;                // ≤120 chars, masked
  components: string[];
  selector: string;
  testId?: string;
  rect: { x: number; y: number; width: number; height: number };
  viewport: { width: number; height: number };
  fingerprint: string;         // tag + text + components, to verify a selector match
  screenshotId?: string;
}
```

Every storage key has exactly one writing context. The others read it and listen to `storage.onChanged`; to change it they send a message to the owner. This rules out two contexts doing read-modify-write on the same object at once. The one exception is `punchlist:templates`, written by the options page and by whoever carries out the panel's template edits (the background, or the userscript); that is safe only because both take the `punchlist:templates` lock around every read-modify-write.

| Key | Area | Contents | Writer |
| --- | --- | --- | --- |
| `punchlist:items` | `local` | `StoredItems` | background |
| `punchlist:sites` | `local` | `StoredSites` | options page |
| `punchlist:templates` | `local` | `StoredTemplates` | options page, background (template editor in the panel) |
| `punchlist:shots:<id>` | `local` | one screenshot | background |
| `punchlist:backup:<items or sites>:<ISO time>` | `local` | unreadable data kept aside (P-STORE-2) | whichever context found it, once |
| `punchlist:tabs` | `session` | which tabs are active and picking | background |

The list of always-allowed origins is not stored: `permissions.getAll` is the source of truth (in Safari it also reflects what the user allowed in Safari's settings). The content script writes nothing; it sends saves, deletions and missing markers to the background by message.

## Messages

All cross-context messages carry the version under the `punchlist` key and are parsed by guards from `core` on receipt (`content-command.ts`, `background-request.ts`, `operation-reply.ts`, `reader-message.ts`); a guard builds a fresh message from the fields it checked. A message that fails parsing, including one of another version after an update, is dropped and logged.

| From → to | Message | Purpose |
| --- | --- | --- |
| background → content | `toggle`, `activate`, `deactivate`, `pick:start`, `pick:cancel` | the icon flips Punchlist with `toggle`; commands |
| content → background | `item:save`, `item:delete`, `items:clear` (scope), with the page key unless everything is cleared | edits and deletes carry the item as opened; the background checks it and writes under the same lock; every tab redraws from `storage.onChanged` |
| content → background | `template:save` (template, expected), `template:delete` (expected) | edits and deletes carry the template as opened; the background writes under the `punchlist:templates` lock only if it still matches |
| content → background | `options:open` | open the extension's template editor (no sender in the panel today) |
| extension response channel | `operation:reply` (`accepted`) | reports whether a command or item change was accepted |
| content → background | `shot:request` (rect) | capture the visible tab |
| content → reader | `components:request` (request id) | read a component chain |
| reader → content | `components:reply` (request id, names) | untrusted |

Picking, the form and the "not found on page" state stay inside the content script and need no messages.

## Element identity and tracking

1. On pick, the content script keeps a `WeakRef` to the node and builds the selector and fingerprint.
2. While the node is connected, markers follow the node.
3. After a reload, or when the node is gone, a selector without positional steps is resolved; a single match whose fingerprint agrees becomes the new node. Positional steps, several matches, no match or a different fingerprint leave the record unresolved.
4. A marker is never drawn on a guess.

## Build, test, run

- WXT builds `packages/extension` once per browser, Manifest V3 in each: `.output/chrome-mv3` (`bun run build`), `.output/firefox-mv3` (`bun run build:firefox`) and `.output/safari-mv3` (`bun run build:safari`). `bun run dev` starts Chromium and `bun run dev:firefox` starts Firefox, both with hot reload.
- The userscript build (D18) is a Vite library build of `src/userscript/main.ts` into `.output/userscript/punchlist.user.js`: `PUNCHLIST_MATCH='https://staging.example.com/*' PUNCHLIST_UPDATE_URL='https://example.com/punchlist.user.js' PUNCHLIST_VERSION=1.2.3 bun run build:userscript`. All three are optional: without sites the file carries a placeholder that matches no real page, and the version defaults to `package.json`. A tag `v*` runs the release workflow, which publishes the placeholder build as a GitHub release asset. It shares the overlay and `core` with the extension and swaps only the ports for ones on the manager's `GM_*` storage and clipboard.
- Safari needs one more step on macOS: `xcrun safari-web-extension-converter` wraps `.output/safari-mv3` into an Xcode project, which builds the app that carries the extension. The generated project is not committed until the Safari distribution question is decided.
- Tests follow the five layers of D17. Unit and integration tests of `core` and of rendering the overlay and the panel from state run on Vitest with happy-dom, using fixtures from `@punchlist/testing`; invariants of `core` get property tests with `fast-check`.
- Vitest browser mode runs the `core` tests again in Chromium, Firefox and WebKit, plus `*.browser.test.ts` files that only real engines can answer, such as selectors with escaped tokens that happy-dom cannot parse. The overlay and panel DOM module will run there too, for `<dialog>`, the top layer, `inert`, focus, `Escape`, shadow DOM and layout. `bun run test:unit` and `bun run test:browser` run one side; `bun run test` runs both.
- End-to-end tests (to be added) run Playwright with the built extension in a persistent context of Playwright's Chromium: activation, picking on a fixture app, the prompt, persistence across reload, the panel over an app's modal dialog and focus trap. happy-dom does not do layout, so anything that depends on real geometry (marquee containment, marker positions, visibility) is verified there or in browser mode.
- Playwright cannot click the toolbar icon or press a command, so end-to-end tests use a test build that adds `host_permissions` for `http://localhost/*` and lets the test enable Punchlist by message. That handler is compiled out of release builds by a build-time constant, never just left unreachable. A release check, added together with the test build, runs on the `build` and `zip` output of every browser and fails if the manifest carries the localhost permission or the built code contains the test handler.
- Firefox, Safari, Edge and Arc, the toolbar icon, the keyboard commands and the permission prompts get a manual pass against the checklist in `docs/product.md` before a release.
- `bun run check` runs lint, format check, type check of every package and tests.

## Permissions

| Permission | Why |
| --- | --- |
| `activeTab` | access to the current tab after a user gesture |
| `scripting` | inject the content script and the MAIN-world reader |
| `storage` | items and settings |
| optional host permissions | "Always allow on this site" (P-ACT-4), requested per origin at runtime |

The Firefox build also carries `browser_specific_settings.gecko` with the extension id (`@punchlist`, to be confirmed unique on AMO before the first signing), `strict_min_version` 140 and `data_collection_permissions` `required: ["none"]`, which AMO requires of new extensions and which states that Punchlist sends nothing. Screenshots need nothing extra under `activeTab` (Firefox 126 and later). Saving screenshots as files, if chosen (see open questions), would add `downloads`.
