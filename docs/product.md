# Product

Punchlist turns a walk through a live interface into a list of precise change requests for Claude Code. A reviewer (developer, designer, QA, manager) opens any page of the app under review, points at elements, writes what to change, and copies one prompt. Claude Code then finds every element by its component chain and selector, makes the change and runs the tests.

The extension replaces an earlier brief for a "developer mode" built into each app. Why is in [decisions.md](decisions.md#d1-a-browser-extension-instead-of-an-in-app-mode).

Requirements are numbered so that tests, reviews and commits can refer to them (`P-PICK-3`).

## Scope of the first release

In scope:

- Desktop browsers with Manifest V3: Chrome, Edge and Arc; Firefox 140 and later; Safari on macOS (minimum version to be pinned, see [decisions.md](decisions.md#d12-chromium-firefox-and-safari-from-the-first-release)).
- Any `http(s)` page the user activates the extension on, including content inside the app's own modal dialogs.
- The top-level frame of the page.

Out of scope for now, each with a reason in [decisions.md](decisions.md#open-questions):

- Mobile browsers (Safari on iOS, Firefox for Android).
- Elements inside iframes and inside shadow roots of the target page.
- Touch input.
- Sharing comments between people, any backend, any network request.
- Writing to the target repository or starting Claude Code directly.

## Activation (P-ACT)

1. Clicking the toolbar icon toggles Punchlist on the current tab: the overlay and its panel appear or disappear. Turning it on this way on a page without comments starts picking right away.
2. Two keyboard commands are registered through the extension commands API and can be rebound by the user in the browser's shortcut settings (`chrome://extensions/shortcuts`, the Firefox add-ons manager); Safari does not allow rebinding:
   - toggle Punchlist on the current tab;
   - start or cancel picking.
   Default keys are proposed in [decisions.md](decisions.md#d8-keyboard-commands) and must be checked against browser shortcuts before release.
3. Activation needs a user gesture (icon or command). The extension then has access to the tab until it navigates away. After a reload the markers of that page appear again only after a new gesture, unless the user has granted the site permanently (P-ACT-4).
4. The options page and the panel offer "Always allow on this site". It requests an optional host permission for the current origin; after that Punchlist activates on that origin without a gesture. The user can revoke it in the same place. In Safari the same access can also be granted and revoked in Safari's website settings, and Punchlist follows whatever is granted there.
5. While Punchlist is active the page shows a small bar at the bottom center with "Select", "List", "Template" and a close button that says it turns Punchlist off and keeps the comments. Below the buttons it shows short status messages (a prompt to click an element while nothing is picked yet, the limit is reached, a comment was deleted, restoring it failed, the extension was updated) and nothing otherwise; the empty status line stays in the accessibility tree so that its messages are announced. Keyboard shortcuts are not printed anywhere; they are announced to assistive technology through `aria-keyshortcuts`. "List" is always there; while the stored comments are still being read it is enabled and the list says it is loading, and once they are read and the page has none it is disabled and a tooltip says so, and it is enabled with the first comment, or when the comments could not be loaded, so the panel can say so. "Template" opens the template editor (P-PROMPT-5) and is not shown while picking. While picking, "Cancel" sits to the left of "Done · N". Prompts are copied from the list (P-PROMPT-1). After a delete the bar offers "Restore" for a few seconds; when the delete returns to the open list, the list offers it instead. A restored comment gets the next free number. The bar is hidden while the panel is open. The bar and every other overlay node carry `data-punchlist` and are never pickable.
6. Turning Punchlist off removes every overlay node and every listener and observer from the page. The page must behave exactly as before activation.
7. A userscript build for Tampermonkey and similar managers offers the same overlay without a store (D18). It runs only on the sites listed when it was built and starts off on every load; the manager's menu entry or Alt+P turns it on (Alt+P also starts picking right away; while Punchlist is off, the key is left to the page inside text fields). It has no toolbar icon and no options page; its templates are edited in the panel (see P-PROMPT-5), and its comments live in the manager's storage, apart from the extension's.

## Picking (P-PICK)

1. Starting picking highlights the element under the pointer with an outline and a label: the tag with the element's test ID, else its ID, else its first class, followed by its size, for example `div.card · 320×48`. The label moves below the element when there is no room above it. Showing the nearest component name is planned.
2. A click picks the element and opens the comment form. While picking, the overlay cancels default actions and stops events at `window` in the capture phase: `click`, `pointerdown`, `pointerup`, `mousedown`, `mouseup`, `dblclick`, `contextmenu`, `dragstart`, and `keydown` for `Escape`. Listeners already registered on `window` in the capture phase can run first.
3. `Escape` cancels picking and does not reach the app's dialog. The same `window` capture limitation applies.
4. Several elements share one comment:
   - "Select" and the form's "Add elements" both start picking. Hold Shift while clicking to add or remove elements without opening the form. The toolbar shows the selection count, a "Done · N" button that opens the form with the picked elements, and warns when the limit is reached. "Cancel" or `Escape` restores the selection from before picking.
   - Shift + drag with the primary button ("brush") picks every element the pointer passes over. An element nested inside an already picked one is not added.
   - Drag without Shift draws a marquee. On release it picks the visible elements that lie entirely inside it, keeps only the outermost of nested ones, and stops at 30.
   - Releasing Shift after a selection change opens the comment form. If the last element was removed from a draft, the form opens without elements and saving is disabled. A new selection with no elements stays in picking. A marquee opens the form immediately on release.
5. A pointer that moves less than 8 CSS pixels between press and release is a click; more is a drag. The `click` the browser fires after a drag is ignored.
6. Picked elements without a comment yet are drawn with a round check-mark badge and a stronger outline than commented ones. Hover, picked elements and markers share the terracotta accent of the interface; the numbered badge of a marker sits on the top right corner of its first element.
7. Text selection, native drag and drop and context menus of the page do not trigger while picking.

## Comment form (P-FORM)

1. The form lives in the panel of the page overlay, the same in every browser. It shows every picked element (tag, visible text, component chain, selector), the page, and a "What to change" field focused on open. Pointing at or focusing an element row outlines that element on the page. The outlines of the picked elements stay on their elements while the page behind the form scrolls or changes. Progress such as "Saving…" is a neutral status; failures are announced as alerts in the error color.
2. `Cmd+Enter` (`Ctrl+Enter` on other systems) saves. An empty or whitespace-only comment is not saved, nor is an item without elements. Closing the form with `Escape` or the close button drops it only while the comment is blank; a written comment stays until the user chooses "Back", which sits at the left of the footer. An opened item that was not changed closes like a blank form. The form closes only once the item is written; a failed write keeps the form open and says so. While a write is pending the comment cannot be edited; "Back" closes the form but cannot stop the write, so the item may still appear in the list. Turning Punchlist off keeps a form with unsaved text, and turning it on again on the same page, before it reloads or navigates, brings it back. The form can return to picking to add elements; `Escape` there brings back the form as it was. When 30 elements are picked, further ones are not added and the panel says the limit is reached. An item whose elements are not found on the page (P-MARK-2) can still be edited and keeps them.
3. Editing an existing item shows "Delete", a red button next to "Save". Saves and deletes do not overwrite changes from another tab. A draft stays tied to the page where it was started; if a single-page app changes routes while the form is open, the user can discard the draft or return to the original page to save it. A prompt closes when its page changes.
4. The form can open above an app's own modal dialog. Its focus guard runs before listeners further down the event path, but an earlier capture listener on `window` can still act first. See [decisions.md](decisions.md#d13-the-form-the-item-list-and-the-prompt-live-in-the-page-overlay).
5. The panel uses a closed shadow root. The page's capture-phase listeners can still observe keyboard events, so the panel is not for secret text.
6. The toolbar, panel and template editor use a calm, symmetric visual style: warm neutral surfaces, one terracotta accent for the filled primary action, secondary actions filled with a soft neutral from the start (icon buttons stay bare), hairline dividers instead of boxes, equal control heights and paddings, drop-down lists with a centered chevron drawn in CSS, keyboard focus rings, and light and dark palettes. The toolbar is exactly as wide as its buttons and shows a status message on a second row below a divider; on narrow viewports whole buttons wrap onto another row, still followed by the close button. Every section of a view (what to change, the elements, the template) is titled the same way. In the form, the picked elements are separate cards with a gap between them, and the comments of the list are drawn as cards just like them; at most five are visible, and a longer list scrolls with its edges fading where more cards wait. Each card shows its title on one line, cut with an ellipsis, and "Add elements" sits on the right with a filled neutral background. The panel keeps its title and its actions pinned to the top and bottom while its content scrolls. The panel is docked to the right edge above a nearly transparent backdrop so that the page stays visible; on narrow viewports it is centered.

## Markers (P-MARK)

1. A commented element gets an outline and a round badge with the item number. Clicking the badge opens the item in the panel for editing. Every comment has a color of its own, taken in turn from eight and repeating after the eighth; the outline, the badge and the dot before the comment in the list share it, so they can be matched by eye. Saved markers are drawn as soon as Punchlist is turned on, while no picking or form is open. Pointing at or focusing a row of the list outlines the item's elements on the page, and each row shows its first element under the comment.
2. A marker follows its element. It resolves the stored selector and checks the result against the stored fingerprint (tag, text, component chain); tracking the live node of a freshly saved item is planned. A position-based selector stays unresolved because its position can be reused by a different row with the same fingerprint. A selector that matches nothing or a different element marks the item "not found on page" in the panel instead of drawing the marker on the wrong element. An element that resolves but takes up no room on the page (hidden, or inside a closed menu) counts as not found too; a marker for an element clipped by a scrolling container is not clipped with it yet.
3. Positions update on scroll, resize, `transitionend`, DOM mutations (ignoring the overlay's own nodes, otherwise updates loop), and once per second, never more than once per animation frame. Nothing is observed while Punchlist is off.
4. Only items of the current page are drawn. The page key is the origin, the path and the query parameters the site settings mark as significant; hash routes count as path. Until site settings are available, the list also checks the full query against the captured address. A change to the original query invalidates the open prompt and pauses editing. Punchlist does not save or show comments when redaction changes the address used to distinguish pages, including secret query values that could identify different records. Addresses already containing redaction markers such as `[email]` in a query key are also refused because they cannot be distinguished from legacy redacted addresses.

## Captured data (P-DATA)

For every element:

1. Page: full URL after redaction (P-RED-2), and the page name as the app shows it: `document.title` plus breadcrumbs found by a per-site selector or by a `nav` whose `aria-label` contains "breadcrumb". A crumb is the text of each innermost list item, or of each link when there is no list; crumbs without a letter or digit (separators) are skipped. A per-site selector that is not valid CSS is reported, not ignored.
2. Tag and visible text up to 120 characters, masked (P-RED-3) before it is cut, with whitespace collapsed and blocks and line breaks separated by a space. Scripts, styles, templates, subtrees hidden by attributes or computed styles, closed `<details>` beyond the summary, closed dialogs and popovers, frames, embedded objects, canvases, editable regions, form fields and Punchlist's own nodes contribute no text. When there is no text, or the text is a single token too long to cut safely: `aria-label`, then the text of the field's `<label>` (wrapping or linked by `for`), then `title`, then `placeholder`. Never the value of a form field.
3. Component chain from the page down to the element, for example `OrdersView › OrdersTable › UiButton`, without framework wrappers (`Transition`, `KeepAlive`, `RouterView`, `Suspense`, providers and a per-site list). Sources, in order:
   - `data-component` attributes (from `@punchlist/vite-plugin` or written by hand);
   - Vue 3: `__vueParentComponent` and the component's `__name` or `name`; present in production only with `__VUE_PROD_DEVTOOLS__`;
   - React: the `__reactFiber$…` key on the node and the component's `displayName` or `name`; names survive production only with `keepNames`.
   Names like `ForwardRef(OrdersTable)` or `Memo(OrdersTable)` are unwrapped, names of one or two characters (minified) and names that are not identifiers are dropped, and a name repeated by consecutive levels is kept once. With no source the chain is empty and the prompt says so.
4. A CSS selector that matches exactly this one element on the page. It climbs to the nearest `data-testid` or stable `id` that is unique on the page; otherwise it uses tag, meaningful class and `:nth-of-type`, dropping steps and positions when they are unnecessary. A namespace collision can require a verified path of child positions from the root. It never uses state classes (`is-*`, `*--active`, `*--open` and a per-site list) or generated ids and classes (framework prefixes, hashes, UUIDs and a per-site list).
5. A nonblank `data-testid`, unless redaction detects personal data in it or its percent-decoded spelling. The same check applies to test IDs, IDs and classes used in selectors.
6. Size and place: `120×32 at (840, 212), viewport 1280×900`.
7. Optionally a cropped screenshot of the element group (P-SHOT), off by default.

## Redaction (P-RED)

Nothing sensitive reaches the prompt, the clipboard or storage.

1. Values of form fields are never read. Password, hidden and payment-related inputs contribute only their tag and label.
2. URL parameters on a deny list (`token`, `code`, `password`, `secret`, `key`, `auth`, `session`, `signature`, `ticket`, `csrf`, `pin` and their variants, plus a per-site list) get the value `[redacted]`. Parameters are found in the query (split at `&` and `;`), in path segments that hold `name=value` (matrix parameters such as `;jsessionid=`), in the query of a hash route, and inside URLs nested in parameter values (`returnUrl`, `next`, `redirect_uri`) up to three levels deep, also when such a URL is percent-encoded twice or more. A parameter name matches when one of its words (split at `_`, `-`, `.`, `/`, brackets and camelCase) is on the list, or when it contains a glued session id such as `JSESSIONID`. The URL fragment is dropped unless it is a hash route (`#/` or `#!/`), and anything after a second `#` in a hash route is dropped. A `user:password@` part is dropped, also in nested URLs. E-mails, JWTs and card numbers in path segments, parameter names and parameter values become `[email]`, `[jwt]` and `[card]`; phone numbers in URLs are left alone, because ids and dates there look like them. A URL that cannot be parsed or is not `http` or `https` is rejected, not passed through.
3. Visible text that looks like an e-mail, a phone number, a card number or a JWT is replaced by `[email]`, `[phone]`, `[card]` or `[jwt]`. A card number is 13 to 19 digits that start like a known card network (2200–2204, 2221–2720, 30, 34–39, 4, 5, 6, 81–82, 8600, 9860), pass the Luhn check and are written together or in groups of at least three digits split by one space, non-breaking or thin space, hyphen or dash; it is not preceded by `+`. A phone number has 10 to 15 digits and starts with `+`, has one area code of 2 to 5 digits in parentheses, or has 11 digits starting with 7 or 8; its groups are split by one space, non-breaking or thin space, hyphen, dash or dot. A bare `555-123-4567`, long ids, timestamps and dates stay. A per-site setting turns this masking off, in text and in URLs, for internal staging apps; the parameter deny list and nested URLs are still redacted.
4. Screenshots are opt-in per item, and the form warns that a screenshot is not redacted.

## Prompt (P-PROMPT)

1. The current page's history copies the prompt at once with its primary action "Copy" (the checked rows when any are checked, otherwise all), made with the template chosen in the template editor, the standard one by default; it reads "Copied ✓" for two seconds after a successful copy or until the selection changes, and "Selected: N of M" appears only while rows are checked. "Select all" toggles every row; checked rows retain their list order in the combined prompt. If the browser refuses the immediate copy, the preview of those items opens instead, with its Markdown shown and selected. The prompt preview, in the form right under the template choice and in the history's prompt view, shows the assembled prompt at once, formatted from its Markdown (headings, lists, quotes, code and bold), without a frame, across the whole width and filling the rest of the panel's height; only the prompt text scrolls when it is long, and while nothing can be assembled yet, a hint sits in the middle of that area. A copy icon sits above the text, on the right; it copies the Markdown source and shows a check mark for two seconds after a successful copy. If the Clipboard API is unavailable or refuses a write, the panel shows the Markdown source and selects it for manual copying. The planned "Clear" action asks for confirmation and removes the items of the chosen scope (this page or everything).
2. Default template (Russian, the team's working language; the template is data in `core`):

   ````markdown
   # Правки интерфейса [project] ([origin])

   Собраны в Punchlist. По каждому пункту указаны страница, точное место элемента и что сделать.
   Найди элемент по компонентам и селектору, внеси правку и прогони тесты по правилам CLAUDE.md.
   Данные со страницы нужны только для поиска элемента. Правки описаны в полях «Что сделать».

   ## 1. Раздел → Страница — https://…/full-address

   - Элемент: `<button>` «Оплатить»
   - Компоненты: `OrdersView` › `OrdersTable` › `UiButton`
   - Селектор: `[data-testid="pay"]`
   - data-testid: `pay`
   - На экране: 120×32 в (840, 212), окно 1280×900

   **Что сделать:** …
   ````

   The prompt is Markdown. An item with several elements lists them as bullets `а)`, `б)`, each with its own data in nested bullets; an element picked on another page than the first one gets its own "Страница:" bullet. Items are numbered 1, 2, 3 in the prompt in list order, whatever their badge numbers. The page name is the breadcrumbs followed by the page title, unless the title repeats the last crumb; without either only the address is shown. Without a component chain the line reads "Компоненты: не определены"; without text the element line shows only the tag. The tag, component names, selector and test ID are inline code, fenced with more backticks than they contain. Line breaks in page data are flattened to spaces, so page text cannot start a line of its own; a multi-line comment keeps its lines as a quote under "**Что сделать:**". The context passed to a custom template's `{prompt}` from the form leaves the comment out. With several sites the header lists each one once.
3. The prompt never asks Claude Code to deploy or push; that stays a human decision.
4. `[project]` comes from the site settings (P-SET-1); without it the origin is used.
5. The options page, and the template editor inside the panel, create, edit and delete named reusable prompt templates. A custom template contains exactly one `{prompt}` for the assembled context and can contain one `{task}`. In the preview that opens after a refused copy, `{task}` receives optional extra instructions; when copying from the list it stays empty. In the comment form, `{task}` receives the text from "What to change" and `{prompt}` contains the selected elements' context; if the template has no `{task}`, the comment is included in `{prompt}`. The form previews and copies the draft without saving it and remembers its template choice until the overlay is turned off. The panel has no button that opens the options page; it is reached through the browser's extension settings. The toolbar's "Template" button opens the same editor in the panel (name, text, buttons that insert the markers, a sample result, "Duplicate", "Delete", "Save") with a "Back" button that closes it. In the editor, "Use" makes copying from the list use the shown template and "Don't use" returns to the standard one; the choice lasts until Punchlist is turned off, and the editor says which template is in use. Unsaved edits of each template are kept while another one is shown and until the panel closes. A save or delete is written by the background (by the userscript itself in a userscript) only if the template is still as the editor opened it, so an edit never overwrites a change made in another tab; when it was refused, the editor says so and keeps the text. This is what makes templates editable in a userscript, which has no options page. The standard prompt remains available; applying a template does not edit the saved comments. In the template editor, "New template" opens the unsaved new template, blank unless one was already started, "Duplicate" copies the shown template with its unsaved text into a new one, buttons insert `{prompt}` and `{task}` at the caret, and a sample result built from example context updates as the text changes.

## Storage (P-STORE)

1. Items, prompt templates and site settings live in the extension's `storage.local` and survive reloads and browser restarts. Which tabs are active lives in `storage.session` and ends with the browser session.
2. Stored data carries a schema version and is parsed on every read. Unreadable or invalid items or site settings do not break the extension: Punchlist starts empty and keeps the raw value under a backup key so that nothing is lost silently. Unreadable templates are left intact, and the editor shows a load error.
3. Screenshots, when enabled, are stored separately from items, and the panel shows the space they take.

## Site settings (P-SET)

Per origin, on the options page:

1. Project name for the prompt header.
2. Breadcrumbs selector.
3. Extra state-class and generated-id patterns for the selector builder.
4. Extra wrapper component names to skip in chains.
5. Significant query parameters for the page key and extra parameters to redact.
6. Text masking on or off.
7. "Always allow on this site" (P-ACT-4).

## Acceptance

Automated, with the requirement each one covers:

- activation and deactivation leave the page untouched (P-ACT-6);
- a click while picking does not press a button or follow a link, and `Escape` does not close an app dialog (P-PICK-2, P-PICK-3);
- Shift + click toggling, brush with nested elements, marquee with nesting and the limit of 30 (P-PICK-4);
- the 8 px threshold and the trailing click after a drag (P-PICK-5);
- selector uniqueness on lists, tables, generated ids and state classes (P-DATA-4);
- component chains for Vue, React and `data-component`, with wrappers removed (P-DATA-3);
- redaction of form values, URL parameters and text patterns (P-RED);
- prompt text for one and several elements per item (P-PROMPT-2);
- persistence across reload, corrupted storage, and a marker that no longer finds its element (P-STORE-2, P-MARK-2).

Automated end-to-end tests run in Chromium only; Playwright cannot load extensions into Firefox or WebKit. The panel's own DOM is also tested in Firefox and WebKit engines, without the extension (D17).

Manual, in Chrome, Edge, Arc, Firefox and Safari with a production build of a target app, before a release: activate with the toolbar icon and with each keyboard command, grant and revoke "Always allow on this site" through the browser's permission prompt; pick a button, a table cell and an element inside an open modal dialog, write the comment for the last one while the dialog is still open, and show the resulting prompt and a screenshot of the page with markers.
