// The overlay's own styles, scoped by its shadow root. The page's styles cannot reach in, and
// `all: initial` on the host keeps inherited page styles out as well.
export const OVERLAY_CSS = `
${theme}
:host {
  all: initial !important;
  position: fixed !important;
  inset: 0 !important;
  pointer-events: none !important;
  z-index: 2147483647 !important;
}

.bar, .panel {
  font: 13px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif;
  color-scheme: light dark;
}

.bar {
  position: fixed;
  left: 50%;
  bottom: max(16px, env(safe-area-inset-bottom));
  transform: translateX(-50%);
  display: grid;
  /* The bar is exactly as wide as its buttons. Without room, the buttons wrap onto another row,
     still followed by the close button; labels never break. */
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 8px 4px;
  width: max-content;
  max-width: calc(100% - 24px);
  padding: 8px;
  pointer-events: auto;
}

.bar-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: 4px;
}
.bar-actions > button { white-space: nowrap; }
.bar.picking { pointer-events: none; }
.bar.picking button:enabled { pointer-events: auto; }
.bar:has(+ .panel[open]) { opacity: 0; }

.hint {
  grid-column: 1 / -1;
  margin-inline: -8px;
  padding: 8px 12px 0;
  border-top: 1px solid #e8e6dc;
  font-size: 12px;
  overflow-wrap: anywhere;
}
/* An empty status line takes no room but stays in the accessibility tree: a live region that
   appears together with its message may not be announced. */
.hint:empty {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  border: 0;
  overflow: hidden;
  clip-path: inset(50%);
}

.highlight, .markers { position: fixed; inset: 0; pointer-events: none; }
.box { position: fixed; pointer-events: none; }
.shield { position: fixed; pointer-events: auto; cursor: crosshair; }
.box.hover { outline: 2px solid #d97757; background: rgb(217 119 87 / 0.06); }
.box.picked { outline: 2px solid #c15f3c; background: rgb(193 95 60 / 0.10); }
.box.spot { outline: 2px solid #c15f3c; background: rgb(193 95 60 / 0.08); }
.box.marker { outline: 1px dashed rgb(193 95 60 / 0.75); }
${markerHueCss()}
.box.picked::after, .marker-badge {
  display: inline-grid;
  place-items: center;
  min-width: 18px;
  height: 18px;
  min-height: 18px;
  padding: 0 4px;
  border-radius: 999px;
  background: #b8552e;
  color: #ffffff;
  font: 600 11px/1 ui-monospace, "SF Mono", Menlo, monospace;
  font-variant-numeric: tabular-nums;
  box-shadow: 0 0 0 2px #faf9f5;
}
.box.picked::after {
  content: "✓";
  position: absolute;
  top: -9px;
  right: -9px;
  padding: 0;
}
.marker-badge {
  position: fixed;
  transform: translate(-50%, -50%);
  pointer-events: auto;
}
button.marker-badge:hover:enabled { filter: brightness(0.85); }

.label {
  position: absolute;
  left: -2px;
  bottom: calc(100% + 4px);
  max-width: min(360px, 90vw);
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 2px 6px;
  border-radius: 4px;
  background: #141413;
  color: #faf9f5;
  font: 11px/1.4 ui-monospace, "SF Mono", Menlo, monospace;
  white-space: nowrap;
}
.label.below { bottom: auto; top: calc(100% + 4px); }

.panel {
  width: min(420px, calc(100% - 24px));
  height: calc(100dvh - 24px);
  max-height: calc(100dvh - 24px);
  padding: 0;
  margin: 12px 12px 12px auto;
  overflow: auto;
  overscroll-behavior: contain;
  /* Room for the pinned header and footer, so a control reached by Tab is not scrolled under them. */
  scroll-padding-block: 72px 64px;
  pointer-events: auto;
}
.panel::backdrop { background: rgb(20 20 19 / 0.06); }

/* Every view is one column with a pinned header and footer split off by hairlines; the same
   16px inset runs down both sides. */
.panel > :is(form, section) {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 100%;
  padding-inline: 16px;
}
.panel-header, .panel-footer {
  position: sticky;
  z-index: 1;
  margin-inline: -16px;
  padding-inline: 16px;
  background-color: #faf9f5;
}
.panel-header {
  top: 0;
  display: grid;
  gap: 2px;
  padding-block: 14px 12px;
  border-bottom: 1px solid #e8e6dc;
}
.panel-footer {
  bottom: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: auto;
  padding-block: 12px;
  border-top: 1px solid #e8e6dc;
}
.panel-footer .actions { margin-inline-start: auto; justify-content: flex-end; }
h2 { margin: 0; font-size: 15px; font-weight: 600; line-height: 1.35; letter-spacing: -0.01em; }
/* Every section of a view is titled the same way. */
h3, .section-title { margin: 0; font-size: 12px; font-weight: 600; color: #696861; }
p { margin: 0; }
.item-page {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font: 11px/1.5 ui-monospace, "SF Mono", Menlo, monospace;
}
.item-page:empty, .elements:empty { display: none; }

.form-elements { display: grid; gap: 8px; }
.form-elements .actions { justify-content: flex-end; }
/* Filled from the start, so it reads as a button before the pointer reaches it. */
.form-elements .actions button { background-color: #f0eee6; }
.form-elements .actions button:hover:enabled { background-color: #e8e6dc; }
/* Every comment is a card of its own, like the picked elements of the form. */
.items {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* Each picked element is a card of its own. Five cards fit (five cards of 48px and four gaps of
   8px); more scroll inside the list, and the edge with more cards behind it fades out. */
.elements {
  display: grid;
  gap: 8px;
  max-height: 272px;
  margin: 0;
  padding: 0;
  list-style: none;
  overflow-y: auto;
  /* A focused card must not rest under a fading edge. */
  scroll-padding-block: 24px;
}
.elements.fade-top {
  -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 24px);
  mask-image: linear-gradient(to bottom, transparent 0, #000 24px);
}
.elements.fade-bottom {
  -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 24px), transparent 100%);
  mask-image: linear-gradient(to bottom, #000 calc(100% - 24px), transparent 100%);
}
.elements.fade-top.fade-bottom {
  -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 24px, #000 calc(100% - 24px), transparent 100%);
  mask-image: linear-gradient(to bottom, transparent 0, #000 24px, #000 calc(100% - 24px), transparent 100%);
}
.element {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 0 8px;
  box-sizing: border-box;
  height: 48px;
  padding: 0 4px 0 12px;
  border-radius: 8px;
  background-color: #f5f4ef;
  overflow-wrap: anywhere;
}
.element:is(:hover, :focus-within) { background-color: #f0eee6; }
.element-title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
.element-selector {
  grid-column: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font: 11px/1.5 ui-monospace, "SF Mono", Menlo, monospace;
  background-color: transparent;
}
.remove { grid-column: 2; grid-row: 1 / span 2; }

.history-controls {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
}
.history-controls { align-items: center; min-height: 32px; font-variant-numeric: tabular-nums; }
.history-controls .muted { font-size: 12px; }
.undo:not([hidden]) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 4px 4px 12px;
  border-radius: 8px;
  background-color: #f5f4ef;
}
.empty { padding-block: 24px; text-align: center; }
.items li {
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr);
  align-items: stretch;
  box-sizing: border-box;
  min-height: 48px;
  border-radius: 8px;
  background-color: #f5f4ef;
  overflow: hidden;
}
.items li:hover { background-color: #f0eee6; }
.items li:has(input:checked) { background-color: #faf0eb; }
.item-check { display: grid; place-items: center; cursor: pointer; }
.item-check input { cursor: pointer; }
button.item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0 8px;
  align-content: center;
  padding: 8px 12px 8px 0;
  border-radius: inherit;
  text-align: start;
}
button.item::after {
  content: "›";
  grid-column: 2;
  grid-row: 1 / span 2;
  align-self: center;
  font-size: 16px;
  color: #696861;
}
button.item:hover:enabled { background-color: transparent; }
/* The card clips its corners, so the ring is drawn inside it and follows the card's radius. */
button.item:focus-visible { outline-offset: -2px; }
.item-title, .item-detail { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.item-title { font-weight: 500; }
.item-title::before {
  content: "";
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-inline-end: 8px;
  border-radius: 50%;
  background: #696861;
}
.item-detail { font: 11px/1.5 ui-monospace, "SF Mono", Menlo, monospace; color: #696861; }
.item-detail:empty { display: none; }
.item-detail.missing { color: #b42318; }
/* The template editor, which takes the prompt view's place. */
.template-row { display: flex; align-items: flex-end; gap: 8px; }
.template-row > label { flex: 1 1 0; min-width: 0; }
.marker-actions { display: flex; flex-wrap: wrap; gap: 4px; margin-top: -8px; }
.marker-actions button { min-height: 28px; font-size: 12px; color: #696861; }
textarea.template-body { font: 12px/1.6 ui-monospace, "SF Mono", Menlo, monospace; }
pre.template-sample {
  box-sizing: border-box;
  max-height: 200px;
  margin: 0;
  padding: 12px;
  overflow: auto;
  border-radius: 8px;
  background-color: #f0eee6;
  font: 12px/1.6 ui-monospace, "SF Mono", Menlo, monospace;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
pre.template-sample:focus-visible { outline: 2px solid #c15f3c; outline-offset: 2px; }
textarea.prompt { max-height: 240px; font: 12px/1.6 ui-monospace, "SF Mono", Menlo, monospace; }
/* The prompt takes the height left in its view, with no frame of its own. Its flex basis is 0, so
   a long text never makes the view taller: the text scrolls inside the area instead, while the
   area's own minimum keeps it from collapsing under the pinned footer. */
.draft-prompt { display: flex; flex: 1 1 0; flex-direction: column; gap: 16px; }
.prompt-area {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  gap: 8px;
  min-height: 160px;
}
.prompt-area > .empty { margin: auto; padding: 0 16px; }

/* The prompt, formatted from its Markdown, across the whole width. */
.prompt-rendered {
  flex: 1 1 0;
  min-height: 0;
  overflow: auto;
  padding: 2px 4px;
  font-size: 13px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.prompt-rendered:focus-visible { outline: 2px solid #c15f3c; outline-offset: -2px; border-radius: 4px; }
.prompt-area > textarea.prompt { flex: 1 1 0; min-height: 0; max-height: none; resize: none; }
/* After a refused copy the Markdown source replaces the formatted text, so the two never split the area. */
.prompt-area:has(> textarea.prompt:not([hidden])) > .prompt-rendered { display: none; }

/* Copy is an icon above the text, at the right: two overlapping sheets drawn in CSS, a check mark
   once copied. */
button.copy-icon {
  flex: none;
  align-self: flex-end;
  position: relative;
  width: 32px;
  min-height: 32px;
  padding: 0;
  color: #696861;
  background-color: #faf9f5;
}
button.copy-icon:disabled { display: none; }
button.copy-icon::before, button.copy-icon::after {
  content: "";
  position: absolute;
  width: 9px;
  height: 11px;
  border: 1.5px solid currentColor;
  border-radius: 2px;
}
button.copy-icon::before { top: 8px; left: 9px; }
button.copy-icon::after { top: 11px; left: 12px; background-color: inherit; }
button.copy-icon.copied { color: #b8552e; }
button.copy-icon.copied::before {
  top: 9px;
  left: 12px;
  width: 5px;
  height: 10px;
  border-width: 0 2px 2px 0;
  border-radius: 0;
  transform: rotate(45deg);
}
button.copy-icon.copied::after { display: none; }
.prompt-rendered :is(p, ul, ol, blockquote, pre) { margin: 0 0 8px; }
.prompt-rendered > :last-child, .prompt-rendered blockquote > :last-child { margin-bottom: 0; }
.prompt-rendered p { white-space: pre-wrap; }
.prompt-rendered .md-heading { margin: 12px 0 6px; font-weight: 600; }
.prompt-rendered .md-heading:first-child { margin-top: 0; }
.prompt-rendered .md-h1 { font-size: 15px; }
.prompt-rendered .md-h2, .prompt-rendered .md-h3 { font-size: 13px; }
.prompt-rendered :is(ul, ol) { padding-inline-start: 18px; }
.prompt-rendered :is(ul, ol) :is(ul, ol) { margin: 2px 0 0; }
.prompt-rendered li + li { margin-top: 2px; }
.prompt-rendered code {
  padding: 1px 4px;
  border-radius: 4px;
  background-color: #f0eee6;
  font: 11.5px/1.5 ui-monospace, "SF Mono", Menlo, monospace;
}
.prompt-rendered pre { padding: 8px 10px; overflow: auto; border-radius: 6px; background-color: #f0eee6; }
.prompt-rendered pre code { padding: 0; background: none; white-space: pre; }
.prompt-rendered blockquote { padding-inline-start: 10px; border-left: 2px solid #dedcd1; color: #3d3d3a; }

@media (prefers-color-scheme: dark) {
  .hint, .panel-header, .panel-footer { border-color: #3e3e38; }
  .panel-header, .panel-footer { background-color: #262624; }
  h3, .section-title, button.item::after, .item-detail { color: #a6a39a; }
  .form-elements .actions button { background-color: #33332f; }
  .form-elements .actions button:hover:enabled { background-color: #3e3e38; }
  button.copy-icon { color: #a6a39a; background-color: #262624; }
  button.copy-icon.copied { color: #d97757; }
  .prompt-rendered:focus-visible, pre.template-sample:focus-visible { outline-color: #d97757; }
  pre.template-sample { background-color: #1f1e1d; }
  .marker-actions button { color: #a6a39a; }
  .prompt-rendered :is(code, pre) { background-color: #33332f; }
  .prompt-rendered pre code { background: none; }
  .prompt-rendered blockquote { border-color: #4a4943; color: #d6d4cc; }
  .element, .items li, .undo:not([hidden]) { background-color: #1f1e1d; }
  .element:is(:hover, :focus-within), .items li:hover { background-color: #33332f; }
  .items li:has(input:checked) { background-color: #3a2a24; }
  .item-detail.missing { color: #fba7a0; }
  .panel::backdrop { background: rgb(0 0 0 / 0.2); }
}

@media (max-width: 520px) {
  .panel { width: calc(100% - 24px); margin: auto; height: auto; }
  /* The panel is as tall as its content here, so the prompt needs a height of its own. */
  .prompt-area { min-height: 240px; }
  .panel::backdrop { background: rgb(20 20 19 / 0.3); }
}

@media (max-width: 420px) {
  .bar-actions > button { padding-inline: 8px; }
}
`;
import theme from "../ui/theme.css?inline";
import { markerHueCss } from "./marker-hues.ts";
