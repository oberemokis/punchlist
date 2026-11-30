import { guardFocus } from "./focus-guard.ts";
import { listenerSwitch } from "./listener-switch.ts";
import { followMarkers, type MarkerFollower } from "./markers-session.ts";
import type { Marker } from "./markers-view.ts";
import type { OverlayPorts } from "./overlay-ports.ts";
import type { OverlayUi } from "./overlay-ui.ts";
import { listenForPickShortcut } from "./pick-shortcut.ts";
import { openPickingSession } from "./picking-session.ts";
import type { PickingHandlers } from "./picking.ts";
import { followPicked } from "./picked-session.ts";
import { stopAll } from "./stop-all.ts";
import { followStored } from "./stored-session.ts";
import { watchPage } from "./watch-page.ts";

interface SessionSetup {
  readonly window: Window;
  readonly ports: OverlayPorts;
  readonly onItems: (value: unknown) => void;
  readonly onReadFailed: () => void;
  readonly onTemplates: (value: unknown) => void;
  readonly onTemplatesFailed: () => void;
  readonly onShortcut: () => void;
  readonly picked: () => readonly Element[];
  readonly markers: () => readonly Marker[];
  readonly picking: Omit<PickingHandlers, "hover" | "layout">;
}

interface SessionMode {
  readonly picking: boolean;
  readonly panelOpen: boolean;
  readonly markers: boolean;
  // The form is open: the outlines of the picked elements follow the page.
  readonly outlines: boolean;
}

interface OverlaySession {
  sync(mounted: OverlayUi, mode: SessionMode): void;
  // The saved items changed: the markers resolve their elements again.
  refreshMarkers(): void;
  stop(): void;
}

// All page subscriptions follow the lifetime of the mounted overlay or one of its views.
export function createOverlaySession(setup: SessionSetup): OverlaySession {
  const {
    window,
    ports,
    onItems,
    onReadFailed,
    onTemplates,
    onTemplatesFailed,
    onShortcut,
    picked,
    markers: markerList,
    picking: handlers,
  } = setup;
  let follower: MarkerFollower | null = null;
  const keys = listenerSwitch((mounted: OverlayUi) =>
    listenForPickShortcut({
      window,
      host: mounted.host,
      onPress: onShortcut,
      onLost: handlers.lost,
    }),
  );
  const items = listenerSwitch(() =>
    followStored({
      read: ports.loadItems,
      watch: ports.watchItems,
      onValue: onItems,
      onError: (error) => {
        console.warn("Punchlist: could not read the items", error);
        onReadFailed();
      },
    }),
  );
  const templates = listenerSwitch(() =>
    followStored({
      read: ports.loadTemplates,
      watch: ports.watchTemplates,
      onValue: onTemplates,
      onError: (error) => {
        console.warn("Punchlist: could not read the prompt templates", error);
        onTemplatesFailed();
      },
    }),
  );
  const guard = listenerSwitch((mounted: OverlayUi) => guardFocus({ window, host: mounted.host }));
  const picking = listenerSwitch((mounted: OverlayUi) =>
    openPickingSession({ window, mounted, picked, handlers }),
  );
  const outlines = listenerSwitch((mounted: OverlayUi) =>
    followPicked({ window, host: mounted.host, view: mounted.highlight, picked }),
  );
  const route = listenerSwitch(() => watchPage(window, handlers.routeChanged));
  const markers = listenerSwitch((mounted: OverlayUi) => {
    const started = followMarkers({
      window,
      host: mounted.host,
      view: mounted.markers,
      markers: markerList,
    });
    follower = started;
    return () => {
      follower = null;
      started.stop();
    };
  });

  return {
    sync(mounted, mode) {
      keys.set(mounted);
      items.set(mounted);
      templates.set(mounted);
      route.set(mounted);
      picking.set(mode.picking ? mounted : null);
      guard.set(mode.panelOpen ? mounted : null);
      markers.set(mode.markers ? mounted : null);
      outlines.set(mode.outlines ? mounted : null);
    },
    refreshMarkers() {
      follower?.refresh();
    },
    stop() {
      stopAll([
        () => markers.set(null),
        () => outlines.set(null),
        () => picking.set(null),
        () => guard.set(null),
        () => keys.set(null),
        () => items.set(null),
        () => templates.set(null),
        () => route.set(null),
      ]);
    },
  };
}
