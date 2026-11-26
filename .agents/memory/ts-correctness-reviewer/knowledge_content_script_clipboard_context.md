# Async Clipboard in a content script requires a secure page

Source: MDN [Interact with the clipboard](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Interact_with_the_clipboard) and [Secure contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts), read 2026-11-26.

`navigator.clipboard.writeText()` requires a secure context. For a content script, running in an isolated extension world does not remove the page's secure-context requirement. Ordinary HTTP staging origins are different from potentially trustworthy loopback origins such as `http://localhost`.

Why it matters: a browser test that supplies a fake clipboard or uses a loopback fixture can pass while the prompt's one-click copy is unavailable on a plain HTTP staging site.

How to apply: check both the one-click copy path and the manual fallback in an installed extension on ordinary HTTP, with HTTPS and loopback as separate cases.
