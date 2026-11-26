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
  font: 13px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif;
  color-scheme: light dark;
}

.bar {
  position: fixed;
  left: 50%;
  bottom: 16px;
  transform: translateX(-50%);
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  align-items: center;
  width: max-content;
  max-width: calc(100vw - 24px);
  padding: 8px 10px;
  pointer-events: auto;
}

.count, .hint, .item-page { overflow-wrap: anywhere; }
.count {
  padding: 3px 7px;
  border-radius: 999px;
}

.bar button { white-space: nowrap; }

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
  width: min(580px, calc(100vw - 24px));
  max-height: calc(100dvh - 24px);
  padding: clamp(14px, 4vw, 22px);
  pointer-events: auto;
}

.panel::backdrop { background: rgb(0 0 0 / 0.42); }
.panel :is(form, section) { display: grid; gap: 12px; }
h2 { margin: 0; font-size: 18px; line-height: 1.25; letter-spacing: -0.02em; }
p { margin: 0; }

.elements, .items { margin: 0; padding: 0; list-style: none; }
.element { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 8px; padding: 8px; border-radius: 8px; overflow-wrap: anywhere; }
.element + .element { margin-top: 6px; }
.element-selector { grid-column: 1; font: 12px ui-monospace, Menlo, monospace; overflow-wrap: anywhere; }
.remove { grid-column: 2; grid-row: 1 / span 2; }

.template-controls, .history-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 8px;
}
.template-controls label { flex: 1 1 192px; }
.items li { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 8px; }
.items li + li { margin-top: 4px; }
.item { width: 100%; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
textarea.prompt { font: 12px/1.5 ui-monospace, Menlo, monospace; }
`;
import theme from "../ui/theme.css?inline";
