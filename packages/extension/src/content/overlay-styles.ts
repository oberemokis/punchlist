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
  font: 14px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif;
  color-scheme: light dark;
}

.bar {
  position: fixed;
  left: 50%;
  bottom: max(16px, env(safe-area-inset-bottom));
  transform: translateX(-50%);
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 4px 8px;
  width: min(520px, calc(100% - 24px));
  padding: 10px 12px;
  pointer-events: auto;
}

.bar-identity { display: grid; justify-items: start; gap: 2px; min-width: 0; }
.bar-actions {
  display: flex;
  align-items: stretch;
  gap: 4px;
}
.bar.picking { pointer-events: none; }
.bar.picking button:enabled { pointer-events: auto; }
.bar:has(+ .panel[open]) { opacity: 0; }
.bar.collapsed { grid-template-columns: minmax(0, 1fr) auto; width: auto; }
.bar.collapsed :is(.bar-actions, .hint) { display: none; }
.bar .brand { min-height: 28px; padding: 2px 6px; margin-inline-start: -6px; }

.count, .hint, .item-page { overflow-wrap: anywhere; }
.count {
  font: 500 11px/1.35 system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
}

.hint {
  grid-column: 1 / -1;
  font-size: 12px;
}

.highlight, .markers { position: fixed; inset: 0; pointer-events: none; }
.box { position: fixed; pointer-events: none; }
.shield { position: fixed; pointer-events: auto; cursor: crosshair; }
.box.hover { outline: 2px solid #8b5cf6; background: rgb(139 92 246 / 0.06); }
.box.picked { outline: 2px solid #6d28d9; background: rgb(109 40 217 / 0.12); }
.box.spot { outline: 2px solid #6d28d9; background: rgb(109 40 217 / 0.10); }
.box.marker { outline: 1px dashed rgb(109 40 217 / 0.7); }
.box.picked::after, .marker-badge {
  display: inline-grid;
  place-items: center;
  min-width: 20px;
  height: 20px;
  min-height: 20px;
  padding: 0 5px;
  border-radius: 999px;
  background: #6d28d9;
  color: #ffffff;
  font: 600 11px/1 system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
  box-shadow: 0 0 0 2px #ffffff;
}
.box.picked::after {
  content: "✓";
  position: absolute;
  top: -10px;
  right: -10px;
}
.marker-badge {
  position: fixed;
  transform: translate(-50%, -50%);
  pointer-events: auto;
}
button.marker-badge:hover:enabled { background: #5b21b6; }

.label {
  position: absolute;
  left: -2px;
  bottom: calc(100% + 2px);
  max-width: min(360px, 90vw);
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 1px 6px;
  border-radius: 4px;
  background: #6d28d9;
  color: #ffffff;
  font: 11px/1.4 ui-monospace, Menlo, monospace;
  white-space: nowrap;
}
.label.below { bottom: auto; top: calc(100% + 2px); }

.panel {
  width: min(420px, calc(100% - 24px));
  height: calc(100dvh - 24px);
  max-height: calc(100dvh - 24px);
  padding: clamp(16px, 5vw, 24px);
  margin: 12px 12px 12px auto;
  overscroll-behavior: contain;
  pointer-events: auto;
}

.panel::backdrop { background: rgb(0 0 0 / 0.06); }
.panel :is(form, section) { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
.panel-header { display: grid; gap: 4px; }
.panel-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding-top: 4px;
}
.panel-footer .actions { margin-inline-start: auto; justify-content: flex-end; }
h2 { margin: 0; font-size: 22px; line-height: 1.2; letter-spacing: -0.035em; }
h3 { margin: 0; font-size: 13px; font-weight: 600; }
p { margin: 0; }
.panel-header p { font-size: 13px; }
.item-page:empty, .elements:empty { display: none; }
.panel-header .item-page { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.field-label { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.shortcut { font-size: 12px; font-weight: 400; }

.form-elements { display: grid; gap: 4px; }
.elements, .items {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.element {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 2px 8px;
  padding: 4px 6px;
  margin-inline: -6px;
  border-radius: 6px;
  overflow-wrap: anywhere;
}
.element:is(:hover, :focus-within) { background-color: #f5f3ff; }
.element-title { font-weight: 500; }
.element-selector {
  grid-column: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font: 11px/1.5 ui-monospace, Menlo, monospace;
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
.history-controls { align-items: center; font-size: 13px; font-variant-numeric: tabular-nums; }
.undo:not([hidden]) { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; }
.empty { padding-block: 8px; }
.items li {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr);
  align-items: stretch;
  border-radius: 8px;
}
.items li:hover { background-color: #f4f4f5; }
.item-check { display: grid; place-items: center; cursor: pointer; }
.item-check input { cursor: pointer; }
button.item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 2px 8px;
  padding-inline-start: 0;
  text-align: start;
}
button.item::after { content: "›"; grid-column: 2; grid-row: 1 / span 2; align-self: center; font-size: 18px; color: #a1a1aa; }
button.item:hover:enabled { background-color: transparent; }
.item-title, .item-detail { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.item-title { font-weight: 500; }
.item-detail { font: 400 12px/1.4 system-ui, sans-serif; color: #62626a; }
.item-detail:empty { display: none; }
.item-detail.missing { color: #b42318; }
textarea.prompt { font: 12px/1.55 ui-monospace, Menlo, monospace; }
.draft-prompt, .draft-result { display: grid; gap: 8px; }
.draft-preview summary { cursor: pointer; padding-block: 4px; font-size: 13px; font-weight: 550; }
.draft-preview summary:focus-visible { outline: 2px solid; outline-offset: 3px; }
.draft-result { padding-block: 8px 4px; }
.draft-result textarea { max-height: 180px; }
.draft-result .actions { justify-content: flex-end; }

@media (prefers-color-scheme: dark) {
  .element:is(:hover, :focus-within) { background-color: #2c2142; }
  .items li:hover { background-color: #27272a; }
  .item-detail { color: #b4b4bc; }
  .item-detail.missing { color: #fba7a0; }
  .box.picked::after, .marker-badge { box-shadow: 0 0 0 2px #18181b; }
}

@media (max-width: 520px) {
  .panel { width: calc(100% - 24px); margin: auto; height: auto; }
  .panel::backdrop { background: rgb(0 0 0 / 0.3); }
}

@media (max-width: 420px) {
  .panel :is(form, section) { gap: 14px; }
  .bar { column-gap: 4px; padding-inline: 8px; }
  .bar-actions > button { padding-inline: 8px; }
}

@media (max-width: 340px) {
  .bar { grid-template-columns: minmax(0, 1fr) auto; }
  .bar-identity { grid-column: 1 / -1; grid-template-columns: auto minmax(0, 1fr); align-items: baseline; gap: 8px; }
}
`;
import theme from "../ui/theme.css?inline";
