import { guardFocus } from "./focus-guard.ts";
import { followItems } from "./item-session.ts";
import { listenerSwitch } from "./listener-switch.ts";
import type { OverlayPorts } from "./overlay-ports.ts";
import type { OverlayUi } from "./overlay-ui.ts";
import { listenForPickShortcut } from "./pick-shortcut.ts";
import { openPickingSession } from "./picking-session.ts";
import type { PickingHandlers } from "./picking.ts";
import { stopAll } from "./stop-all.ts";
import { watchPage } from "./watch-page.ts";

interface SessionSetup {
  readonly window: Window;
  readonly ports: OverlayPorts;
  readonly onItems: (value: unknown) => void;
  readonly onReadFailed: () => void;
  readonly onShortcut: () => void;
  readonly picked: () => readonly Element[];
  readonly picking: Omit<PickingHandlers, "hover" | "layout">;
}

interface SessionMode {
  readonly picking: boolean;
  readonly panelOpen: boolean;
}

interface OverlaySession {
  sync(mounted: OverlayUi, mode: SessionMode): void;
  stop(): void;
}

// All page subscriptions follow the lifetime of the mounted overlay or one of its views.
export function createOverlaySession(setup: SessionSetup): OverlaySession {
  const { window, ports, onItems, onReadFailed, onShortcut, picked, picking: handlers } = setup;
  const keys = listenerSwitch((mounted: OverlayUi) =>
    listenForPickShortcut({
      window,
      host: mounted.host,
      onPress: onShortcut,
      onLost: handlers.lost,
    }),
  );
  const items = listenerSwitch(() => followItems({ ports, onItems, onReadFailed }));
  const guard = listenerSwitch((mounted: OverlayUi) => guardFocus({ window, host: mounted.host }));
  const picking = listenerSwitch((mounted: OverlayUi) =>
    openPickingSession({ window, mounted, picked, handlers }),
  );
  const route = listenerSwitch(() => watchPage(window, handlers.routeChanged));

  return {
    sync(mounted, mode) {
      keys.set(mounted);
      items.set(mounted);
      route.set(mounted);
      picking.set(mode.picking ? mounted : null);
      guard.set(mode.panelOpen ? mounted : null);
    },
    stop() {
      stopAll([
        () => picking.set(null),
        () => guard.set(null),
        () => keys.set(null),
        () => items.set(null),
        () => route.set(null),
      ]);
    },
  };
}
