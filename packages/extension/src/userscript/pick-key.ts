import { HOST_SELECTOR } from "../content/overlay-ui.ts";
import { isSynthetic } from "../content/synthetic-event.ts";

const EDITABLE = "input, textarea, select, [contenteditable]";

function isEditable(node: EventTarget | undefined): boolean {
  return (
    node instanceof Element && (node.matches(EDITABLE) || (node as HTMLElement).isContentEditable)
  );
}

// Alt+P while Punchlist is off starts picking in a userscript, which has no toolbar icon
// (docs/decisions.md, D18). While Punchlist is on, its own handler takes the key first. This one
// leaves alone keys typed into the overlay (Option+P types a letter on macOS), keys typed into the
// page's own fields, and keys the page fakes, so only a real press outside text input is taken.
export function takePickKey(event: KeyboardEvent, start: () => void): void {
  if (!event.altKey || event.code !== "KeyP" || isSynthetic(event)) return;

  const path = event.composedPath();
  if (path.some((node) => node instanceof Element && node.matches(HOST_SELECTOR))) return;
  if (isEditable(path[0])) return;

  event.preventDefault();
  event.stopImmediatePropagation();
  start();
}
