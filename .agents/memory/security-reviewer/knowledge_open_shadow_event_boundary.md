# Trusted events do not authenticate open-shadow state

Source: `packages/extension/src/content/overlay-ui.ts`, `build.ts`, `panel-form.ts` and
`panel-prompt.ts`, reviewed on 2026-11-26; DOM Standard, `Event.isTrusted`.

An open shadow root gives page script access to the same DOM nodes the isolated content script
uses. `isTrusted` describes the event's provenance; it does not authenticate a form control's
value or the current placement and presentation of a button. A listener also stays on the node
when the node moves or the view is replaced.

When reviewing an in-page UI that can write storage or the clipboard, check that the control
still belongs to the current view and that its data could not have been replaced by the page.
Prefer keeping actionable controls in an extension-owned surface or a closed root on a host
the page cannot define as a custom element. Closing the root does not make the host's
availability or the user's keystrokes private.
