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
  width: min(384px, calc(100% - 24px));
  padding: 10px 12px;
  pointer-events: auto;
}

.bar-identity { display: grid; gap: 2px; }
.bar-actions {
  display: flex;
  align-items: stretch;
  gap: 4px;
}
.bar.picking { pointer-events: none; }
.bar.picking button:enabled { pointer-events: auto; }
.bar:has(+ .panel[open]) { opacity: 0; }

.count, .hint, .item-page { overflow-wrap: anywhere; }
.count {
  font: 500 11px/1.35 system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
}

.hint {
  grid-column: 1 / -1;
  font-size: 12px;
}

.highlight { position: fixed; inset: 0; pointer-events: none; }
.box { position: fixed; pointer-events: none; }
.shield { position: fixed; pointer-events: auto; cursor: crosshair; }
.box.hover { outline: 2px solid #0a66d9; background: rgb(10 102 217 / 0.08); }
.box.picked { outline: 2px solid #7c3aed; background: rgb(124 58 237 / 0.10); }
.box.picked::after {
  content: "✓";
  position: absolute;
  top: 0;
  right: 0;
  padding: 1px 5px;
  border-radius: 0 0 0 4px;
  background: #6d28d9;
  color: white;
  font: 600 12px/1.4 system-ui, sans-serif;
}

.label {
  position: absolute;
  left: 0;
  bottom: 100%;
  padding: 1px 6px;
  background: #0a66d9;
  color: #ffffff;
  font: 11px/1.4 ui-monospace, Menlo, monospace;
  white-space: nowrap;
}

.panel {
  width: min(560px, calc(100% - 24px));
  max-height: calc(100dvh - 24px);
  padding: clamp(16px, 5vw, 24px);
  margin: auto;
  overscroll-behavior: contain;
  pointer-events: auto;
}

.panel::backdrop { background: rgb(0 0 0 / 0.38); }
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
  padding: 4px 0;
  overflow-wrap: anywhere;
}
.element-title { font-weight: 500; }
.element-selector {
  grid-column: 1;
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
.template-controls label { flex: 1 1 192px; }
.history-controls { align-items: center; font-size: 13px; font-variant-numeric: tabular-nums; }
.empty { padding-block: 8px; }
.items li {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr);
  align-items: center;
  border-radius: 6px;
}
.items li input { justify-self: start; cursor: pointer; }
button.item {
  padding-inline-start: 0;
  font-weight: 500;
  text-align: start;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
textarea.prompt { font: 12px/1.55 ui-monospace, Menlo, monospace; }
.draft-prompt, .draft-result { display: grid; gap: 8px; }
.draft-preview summary { cursor: pointer; padding-block: 4px; font-size: 13px; font-weight: 550; }
.draft-preview summary:focus-visible { outline: 2px solid; outline-offset: 3px; }
.draft-result { padding-block: 8px 4px; }
.draft-result textarea { max-height: 180px; }
.draft-result .actions { justify-content: flex-end; }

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
