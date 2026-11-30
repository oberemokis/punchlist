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
  /* The actions keep their width and the count gives way: auto tracks are sized before fr. */
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 8px 4px;
  width: min(560px, calc(100% - 24px));
  padding: 8px;
  pointer-events: auto;
}

.bar-identity {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding-inline-start: 4px;
}
.bar-actions { display: flex; align-items: center; justify-content: flex-end; gap: 4px; }
.bar-actions > button { white-space: nowrap; }
.bar.picking { pointer-events: none; }
.bar.picking button:enabled { pointer-events: auto; }
.bar:has(+ .panel[open]) { opacity: 0; }
.bar.collapsed { grid-template-columns: auto auto; width: auto; }
.bar.collapsed .bar-identity { grid-column: auto; }
.bar.collapsed :is(.bar-actions, .hint) { display: none; }
.bar .brand { flex: none; padding-inline: 6px; margin-inline-start: -4px; white-space: nowrap; }

.count {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font: 11px/1.5 ui-monospace, "SF Mono", Menlo, monospace;
  font-variant-numeric: tabular-nums;
}

.hint {
  grid-column: 1 / -1;
  margin-inline: -8px;
  padding: 8px 12px 0;
  border-top: 1px solid #e8e6dc;
  font-size: 12px;
  overflow-wrap: anywhere;
}
.hint:empty { display: none; }

.highlight, .markers { position: fixed; inset: 0; pointer-events: none; }
.box { position: fixed; pointer-events: none; }
.shield { position: fixed; pointer-events: auto; cursor: crosshair; }
.box.hover { outline: 2px solid #d97757; background: rgb(217 119 87 / 0.06); }
.box.picked { outline: 2px solid #c15f3c; background: rgb(193 95 60 / 0.10); }
.box.spot { outline: 2px solid #c15f3c; background: rgb(193 95 60 / 0.08); }
.box.marker { outline: 1px dashed rgb(193 95 60 / 0.75); }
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
button.marker-badge:hover:enabled { background: #a14a28; }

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
h3 { margin: 0; font-size: 12px; font-weight: 600; color: #696861; }
p { margin: 0; }
.item-page {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font: 11px/1.5 ui-monospace, "SF Mono", Menlo, monospace;
}
.item-page:empty, .elements:empty { display: none; }
.field-label { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.shortcut { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 400; }

.form-elements { display: grid; gap: 8px; }
.form-elements .actions { justify-content: flex-start; }
.elements, .items {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
  border-radius: 8px;
  background-color: #f5f4ef;
  overflow: hidden;
}
.element + .element, .items li + li { border-top: 1px solid #e8e6dc; }
.element {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 0 8px;
  padding: 6px 4px 6px 12px;
  overflow-wrap: anywhere;
}
.element:is(:hover, :focus-within) { background-color: #f0eee6; }
.element-title { font-weight: 500; }
.element-selector {
  grid-column: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font: 11px/1.5 ui-monospace, "SF Mono", Menlo, monospace;
  background-color: transparent;
}
.remove { grid-column: 2; grid-row: 1 / span 2; }

.template-controls, .history-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 8px;
}
.template-controls label { flex: 1 1 160px; }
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
}
.items li:hover { background-color: #f0eee6; }
.items li:has(input:checked) { background-color: #faf0eb; }
.item-check { display: grid; place-items: center; cursor: pointer; }
.item-check input { cursor: pointer; }
button.item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0 8px;
  padding: 8px 12px 8px 0;
  border-radius: 0;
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
/* The row group clips its rounded corners, so the ring is drawn inside the row. */
button.item:focus-visible { outline-offset: -2px; }
.item-title, .item-detail { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.item-title { font-weight: 500; }
.item-detail { font: 11px/1.5 ui-monospace, "SF Mono", Menlo, monospace; color: #696861; }
.item-detail:empty { display: none; }
.item-detail.missing { color: #b42318; }
textarea.prompt { font: 12px/1.6 ui-monospace, "SF Mono", Menlo, monospace; }
.draft-prompt, .draft-result { display: grid; gap: 8px; }
.draft-preview summary { width: fit-content; cursor: pointer; border-radius: 4px; font-size: 12px; font-weight: 500; color: #696861; }
.draft-result { padding-top: 8px; }
.draft-result textarea { max-height: 180px; }

@media (prefers-color-scheme: dark) {
  .hint, .panel-header, .panel-footer, .element + .element, .items li + li { border-color: #3e3e38; }
  .panel-header, .panel-footer { background-color: #262624; }
  h3, button.item::after, .item-detail, .draft-preview summary { color: #a6a39a; }
  .elements, .items, .undo:not([hidden]) { background-color: #1f1e1d; }
  .element:is(:hover, :focus-within), .items li:hover { background-color: #33332f; }
  .items li:has(input:checked) { background-color: #3a2a24; }
  .item-detail.missing { color: #fba7a0; }
  .panel::backdrop { background: rgb(0 0 0 / 0.2); }
}

@media (max-width: 520px) {
  .panel { width: calc(100% - 24px); margin: auto; height: auto; }
  .panel::backdrop { background: rgb(20 20 19 / 0.3); }
}

/* Without room for one row, the name and count take their own row and the buttons sit under
   them, still followed by the close button. Labels never break, so whole buttons wrap instead. */
@media (max-width: 600px) {
  .bar { grid-template-columns: minmax(0, 1fr) auto; }
  .bar-identity { grid-column: 1 / -1; }
  .bar-actions { justify-content: flex-start; flex-wrap: wrap; }
}

@media (max-width: 420px) {
  .bar-actions > button { padding-inline: 8px; }
  .template-controls label { flex-basis: 100%; }
}
`;
import theme from "../ui/theme.css?inline";
