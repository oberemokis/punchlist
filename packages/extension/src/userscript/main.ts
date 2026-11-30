import { createOverlay, type Overlay } from "../content/overlay.ts";
import { createGmPorts, type GmApi } from "./gm-ports.ts";
import { takePickKey } from "./pick-key.ts";

// The userscript entry (docs/decisions.md, D18): the same overlay as the extension's content
// script, on the manager's storage and clipboard. There is no toolbar icon, so Punchlist is
// turned on from the manager's menu or with Alt+P, and it starts off on every page load.
declare function GM_getValue(key: string): unknown;
declare function GM_setValue(key: string, value: unknown): void;
declare function GM_addValueChangeListener(
  key: string,
  listener: (key: string, oldValue: unknown, newValue: unknown, remote: boolean) => void,
): unknown;
declare function GM_removeValueChangeListener(id: unknown): void;
declare function GM_registerMenuCommand(caption: string, onClick: () => void): unknown;
declare function GM_setClipboard(text: string, type: string, onDone?: () => void): void;

// Managers that support the callback tell when the copy is done; the others get a short wait.
const CLIPBOARD_WAIT_MS = 500;

const gm: GmApi = {
  getValue: (key) => GM_getValue(key),
  setValue: (key, value) => GM_setValue(key, value),
  addValueChangeListener: (key, listener) => GM_addValueChangeListener(key, listener),
  removeValueChangeListener: (id) => GM_removeValueChangeListener(id),
  setClipboard: (text) =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, CLIPBOARD_WAIT_MS);
      GM_setClipboard(text, "text", () => {
        clearTimeout(timer);
        resolve();
      });
    }),
};

function make(): Overlay {
  return createOverlay({
    window,
    ports: createGmPorts({ gm, navigator, crypto, now: () => new Date() }),
  });
}

let overlay = make();

// An overlay that took itself down (another copy took over the page) answers false for good, so a
// command then builds a new one instead of being swallowed.
function run(type: "toggle" | "pick:start"): void {
  if (overlay.command(type)) return;

  overlay = make();
  overlay.command(type);
}

try {
  GM_registerMenuCommand("Punchlist: включить или выключить", () => run("toggle"));
} catch (error) {
  // Without a menu, Alt+P still turns Punchlist on.
  console.warn("Punchlist: no menu entry", error);
}

document.addEventListener("keydown", (event) => takePickKey(event, () => run("pick:start")), {
  capture: true,
});
