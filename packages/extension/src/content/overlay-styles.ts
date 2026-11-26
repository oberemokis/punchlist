// The overlay's own styles, scoped by its shadow root. The page's styles cannot reach in, and
// `all: initial` on the host keeps inherited page styles out as well.
export const OVERLAY_CSS = `
:host {
  all: initial !important;
  position: fixed !important;
  inset: 0 !important;
  pointer-events: none !important;
  z-index: 2147483647 !important;
}

* { box-sizing: border-box; }

.bar, .panel {
  font: 13px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif;
  color: #1d1d1f;
}

.bar {
  position: fixed;
  left: 50%;
  bottom: 16px;
  transform: translateX(-50%);
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 8px 10px 8px 14px;
  border-radius: 10px;
  background: #ffffff;
  box-shadow: 0 4px 20px rgb(0 0 0 / 0.25);
  pointer-events: auto;
  white-space: nowrap;
}

.count, .hint { color: #6e6e73; }

button {
  font: inherit;
  padding: 4px 10px;
  border: 1px solid #c7c7cc;
  border-radius: 6px;
  background: #f5f5f7;
  color: inherit;
  cursor: pointer;
}

button:disabled { opacity: 0.5; cursor: default; }
button.primary { background: #0a66d9; border-color: #0a66d9; color: #ffffff; }
button.danger { color: #c4271b; }
button.close, button.remove { border: none; background: none; font-size: 16px; padding: 0 6px; }

.highlight { position: fixed; inset: 0; pointer-events: none; }
.box { position: fixed; pointer-events: none; }
.shield { position: fixed; pointer-events: auto; cursor: crosshair; }
.box.hover { outline: 2px solid #0a66d9; background: rgb(10 102 217 / 0.08); }
.box.picked { outline: 2px dashed #e07b00; }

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
  width: min(520px, calc(100vw - 32px));
  max-height: calc(100vh - 32px);
  padding: 16px;
  border: none;
  border-radius: 12px;
  background: #ffffff;
  box-shadow: 0 8px 40px rgb(0 0 0 / 0.3);
  pointer-events: auto;
}

.panel::backdrop { background: rgb(0 0 0 / 0.2); }

h2 { margin: 0 0 12px; font-size: 15px; }

.elements, .items { margin: 0 0 12px; padding: 0; list-style: none; }
.element { display: grid; grid-template-columns: 1fr auto; gap: 2px 8px; padding: 6px 0; border-bottom: 1px solid #e5e5ea; }
.element-selector { grid-column: 1; color: #6e6e73; font: 12px ui-monospace, Menlo, monospace; overflow-wrap: anywhere; }
.remove { grid-column: 2; grid-row: 1 / span 2; }

label { display: grid; gap: 4px; }

textarea {
  width: 100%;
  padding: 8px;
  border: 1px solid #c7c7cc;
  border-radius: 6px;
  font: inherit;
  resize: vertical;
}

textarea.prompt { font: 12px/1.5 ui-monospace, Menlo, monospace; }

.notice { min-height: 1.4em; margin: 8px 0; color: #c4271b; }
.empty { color: #6e6e73; }
.item { width: 100%; margin: 2px 0; text-align: left; overflow: hidden; text-overflow: ellipsis; }
.actions { display: flex; flex-wrap: wrap; gap: 8px; }
`;
