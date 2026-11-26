import { isSynthetic } from "./synthetic-event.ts";

export interface PickShortcutSetup {
  readonly window: Window;
  readonly host: Element;
  readonly onPress: () => void;
  // The host left the page: another copy of the content script took over, so this one must let go.
  readonly onLost: () => void;
}

// Alt+P starts or cancels picking while Punchlist is on (P-ACT-2 until browser commands exist).
// The key is taken from the page; keys typed into the panel and keys the page fakes are left alone.
export function listenForPickShortcut({
  window,
  host,
  onPress,
  onLost,
}: PickShortcutSetup): () => void {
  function onKeyDown(event: KeyboardEvent): void {
    if (!host.isConnected) {
      onLost();
      return;
    }

    if (!event.altKey || event.code !== "KeyP" || isSynthetic(event)) return;
    if (event.composedPath().includes(host)) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    onPress();
  }

  window.addEventListener("keydown", onKeyDown, { capture: true });
  return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
}
