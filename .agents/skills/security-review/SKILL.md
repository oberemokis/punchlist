---
name: security-review
description: >-
  Security pass for changes that touch a trust boundary of the extension:
  manifest permissions, host permissions and CSP, untrusted page data and
  forged postMessage from the page, redaction of secrets and personal data
  before the prompt, screenshots, the clipboard, remote code and network
  access.
---

# Security review

Read the root [AGENTS.md](../../../AGENTS.md), the requested diff and
[review-orchestration](../review-orchestration/SKILL.md) for scope, severity,
the report and reviewer memory. Review source and evidence read-only; the main
task runs checks.

## Trust boundaries of this system

- **Permissions.** Every permission and host permission is attack surface and a
  reason for a store warning. Check the generated `manifest.json` of every
  browser build (Chromium, Firefox, Safari), not only `wxt.config.ts`:
  `activeTab` is preferred over host permissions; broad host patterns
  (`<all_urls>`, `*://*/*`) belong in optional host permissions requested at
  the moment of use; content scripts are injected on demand rather than
  declared for every page unless a decision says otherwise. The builds differ:
  Firefox carries `browser_specific_settings.gecko` (extension id,
  `strict_min_version`), and Safari wraps its build in an Xcode app where the
  user also grants site access in Safari's settings; check that a per-browser
  difference does not widen access in one build. For an API that needs a
  permission (for example `captureVisibleTab`, `scripting`, `clipboardWrite`),
  check in the Chrome documentation, MDN and Apple's Safari documentation
  which permission it really requires in each browser instead of adding one
  that is not needed.
- **The page and the MAIN world.** Everything read from the page is untrusted:
  DOM text, attributes, `data-component`, `data-testid`, class names, URLs,
  titles. The MAIN-world script shares its JavaScript realm with the page, so
  page code can replace globals and prototypes it uses and can post any
  message the MAIN-world script can. Check that the content script validates
  every `window` `message` event (`event.source`, origin, shape, version,
  string types and length caps), treats the content as data only, and never
  lets it select a privileged action, a tab, a storage key or a permission.
  Check that nothing from the extension (state, other tabs' data, settings)
  is posted to the page.
- **Extension pages.** The options page runs with extension privileges.
  Page-derived text rendered there as markup (`innerHTML` or another sink
  oxlint bans) instead of `textContent`, or a
  URL in `href`/`src` without scheme checks is script injection into a
  privileged context. Check the CSP of extension pages for `unsafe-eval`,
  remote script sources and relaxed defaults.
- **The overlay and its panel.** The overlay, including the panel with the
  comment form, the item list and the prompt, lives in the page. Check that
  it renders page-derived text with `textContent`, not markup; that its
  shadow root mode matches the decision (open or closed is an open question
  in `docs/decisions.md` until decided); and that it does not expose
  extension state through the DOM, attributes or events the page can read.
  Key and focus events from the form reach the page's listeners (retargeted
  to the host), so the page can observe what the reviewer types: nothing
  secret is shown or typed there. The page can dispatch synthetic events at
  the host or the panel; check that privileged actions (save, delete, clear,
  copy, screenshot) need a trusted user gesture (`isTrusted`) and that the
  content script, not the page, chooses what is sent to the background.
- **Redaction.** Before anything reaches the prompt, the clipboard or storage:
  form control values (including `value` attributes and password, hidden and
  autocomplete-sensitive fields), URL query and fragment parameters that look
  like secrets (`token`, `code`, `password`, `key`, `session`, `auth`, OAuth
  fragments), and PII-looking text (emails, phone numbers, card numbers). Check
  that redaction runs on every path that builds the prompt, that it happens in
  core before rendering, and that a redaction failure stops the output rather
  than letting raw data through.
- **The prompt.** Page text and component names inside the prompt are
  untrusted input to Claude Code. Check that page-derived fields are clearly
  delimited as data, that a comment or page text cannot break the prompt's
  structure (fences, headings, separators), and that length caps hold.
- **Screenshots.** A cropped screenshot can contain secrets the text redaction
  cannot see. Check that captures happen only on an explicit user action,
  include only the selected region, are not stored longer than the decision
  says, and that the user can see what goes out.
- **Clipboard.** Check that only the rendered, redacted prompt is written and
  only after a user gesture. "Copy" runs in the content script, where
  `navigator.clipboard` depends on the page's focus and Permissions-Policy:
  a denied write must be reported, and a fallback through another context
  must not widen permissions beyond what a decision allows.
- **Remote code and network.** No remote scripts, `eval`, `new Function`,
  string `setTimeout`, or dynamic `import()` of URLs. No network requests at
  all: flag `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, remote
  images or fonts in extension pages, and analytics added by a dependency.

## Input and resources

Follow untrusted input through validation and downstream use: unknown fields,
missing versus `null`, oversized text, deeply nested data, huge DOM subtrees,
very long attribute values, many selected elements. Check size, count and time
limits where the path needs them; do not invent universal thresholds.

## Dependencies and configuration

Inspect changed dependencies, `bun.lock`, scripts, `wxt.config.ts`, the
generated manifest and host configuration (`.opencode/opencode.json`) for the
affected boundary. A dependency bundled into the extension runs with its privileges:
check it for network access, `eval` and install scripts. Do not install
scanners or update dependencies to complete a review; report unavailable
checks.

## Evidence and report

For each finding: the location, the realistic attacker-controlled input or
state (usually a hostile or merely careless web page), the boundary crossed,
the observable consequence and how to verify it. Distinguish a demonstrated
defect from an unverified risk. Never print a secret value in a finding or a
reproducer. Recommend checks for forged messages, markup injection, redaction
bypass and permission scope; the main task decides which to run.
