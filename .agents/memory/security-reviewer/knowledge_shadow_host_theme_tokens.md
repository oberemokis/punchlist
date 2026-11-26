# Closed shadow roots still inherit host theme tokens

Source: [CSS Cascade 5 §3.2 and §6.1](https://www.w3.org/TR/css-cascade-5/),
`packages/extension/src/ui/theme.css`, and `packages/extension/src/content/overlay-styles.ts`,
reviewed on 2026-11-26.

Styles in the page and in the shadow tree can both declare a property on the
host. Normal declarations from the outer context win over normal `:host`
declarations, and custom properties inherit into the shadow tree in either root
mode. The `all` shorthand does not reset custom properties.

Why it matters: a host-level theme default does not protect the presentation of
the extension's clipboard preview. Color tokens used in the `background`
shorthand also have an image-valued path.

How to apply: set theme tokens on the private shadow descendants that consume
them, use `background-color` for palette colors, and check the light and dark
rules for the same boundary. This isolates ordinary cascade and inheritance.

[CSS Properties and Values API §2.8](https://drafts.css-houdini.org/css-properties-values-api-1/#shadow-dom)
and Chromium's `PropertyRegistration::From` use a document-wide registry, as
confirmed on 2026-11-26. A registration from the page can still change the type,
initial value or inheritance of a matching custom property in a closed shadow
root. For a palette that must remain independent of the page, use literal
values in the shipped shadow stylesheet or resolve shared tokens at build time.
