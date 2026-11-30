// Keyboard shortcuts as the user's platform writes them: Apple keyboards label the keys with
// symbols (⌥, ⌘), others with names (Alt, Ctrl).
export interface ShortcutLabels {
  readonly pick: string;
  readonly save: string;
  // The value of aria-keyshortcuts for the save shortcut.
  readonly saveKeys: string;
}

const APPLE_PLATFORM = /Mac|iPhone|iPad|iPod/u;

const APPLE_LABELS: ShortcutLabels = { pick: "⌥P", save: "⌘↵", saveKeys: "Meta+Enter" };
const OTHER_LABELS: ShortcutLabels = { pick: "Alt+P", save: "Ctrl+↵", saveKeys: "Control+Enter" };

export function shortcutLabelsOf(navigator: Navigator | undefined): ShortcutLabels {
  // `platform` is deprecated but still the one value every target browser reports.
  const platform = navigator === undefined ? "" : navigator.platform || navigator.userAgent;

  return APPLE_PLATFORM.test(platform) ? APPLE_LABELS : OTHER_LABELS;
}
