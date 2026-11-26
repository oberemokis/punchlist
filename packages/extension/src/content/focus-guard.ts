// Keeps the page's focus traps from pulling focus out of Punchlist.
//
// An app modal usually traps focus: when focus leaves it, a `focusout` or `focusin` listener puts
// it back. Chromium and Firefox make an earlier modal dialog inert once the panel opens above it,
// so that refocus fails there. WebKit does not (probed in Playwright's WebKit 27.2): the app wins
// and the panel loses its field. The guard stops, at the start of the capture path on window,
// every focus event that moves focus into Punchlist or lands on it, so the page never learns that
// focus left it. A page listener on window registered earlier still sees the event first.

const ENTERING = ["focusout", "blur"] as const;
const LANDING = ["focusin", "focus"] as const;

export interface FocusGuardSetup {
  readonly window: Window;
  readonly host: Element;
}

export function guardFocus(setup: FocusGuardSetup): () => void {
  const { window, host } = setup;
  const controller = new AbortController();
  const options = { capture: true, signal: controller.signal };

  const stop = (event: Event): void => {
    event.stopImmediatePropagation();
  };

  for (const type of ENTERING) {
    window.addEventListener(
      type,
      (event) => {
        if (event.relatedTarget === host) stop(event);
      },
      options,
    );
  }

  for (const type of LANDING) {
    window.addEventListener(
      type,
      (event) => {
        if (event.target === host) stop(event);
      },
      options,
    );
  }

  return () => {
    controller.abort();
  };
}
