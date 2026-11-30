import {
  emptyItems,
  isBlankText,
  INITIAL_OVERLAY_STATE,
  parseStoredTemplates,
  renderPrompt,
  renderPromptTemplate,
  transition,
  type ContentCommandType,
  type Item,
  type OverlayEvent,
  type OverlayState,
  type PromptTemplate,
  type StoredItems,
} from "@punchlist/core";

import { createBarCommands } from "./bar-commands.ts";
import { draftTargets } from "./draft-targets.ts";
import { liveElementsOf } from "./item-elements.ts";
import { liveElementOf } from "./live-element.ts";
import type { OverlayPorts } from "./overlay-ports.ts";
import { createOverlaySession } from "./overlay-session.ts";
import { mountOverlayUi, type OverlayUi, type UiActions } from "./overlay-ui.ts";
import { pageItemsOf, pageOf, storedItemsOf, type PageLocation } from "./page-items.ts";
import { panelModelOf } from "./panel-model-of.ts";
import { createPickedRows } from "./picked-rows.ts";
import { recordOf } from "./record-of.ts";
import { runEffect } from "./run-effect.ts";
import { createTargets } from "./targets.ts";
import { createTemplateCommands } from "./template-commands.ts";

export interface OverlaySetup {
  readonly window: Window;
  readonly ports: OverlayPorts;
}

export interface Overlay {
  command(type: ContentCommandType): boolean;
  dispose(): void;
}

// The content script's controller. The overlay state and its transitions live in core; this
// module only feeds events in, renders the result and carries out the effects. Everything it
// adds to the page (the host, every listener) exists only while Punchlist is on (P-ACT-6).
export function createOverlay({ window, ports }: OverlaySetup): Overlay {
  const { document } = window;
  const targets = createTargets();
  const rows = createPickedRows(targets);
  let state: OverlayState = INITIAL_OVERLAY_STATE;
  let stored: StoredItems = emptyItems();
  let ui: OverlayUi | null = null;
  let shownUrl = document.URL;
  let shownPage = pageOf(shownUrl);
  let selectionPage: PageLocation | null = null;
  let originalItem: Item | null = null;
  let promptIds: ReadonlySet<string> | null = null;
  let templates: readonly PromptTemplate[] = [];
  let templatesFailed = false;
  let deleteFailed = false;
  let readFailed = false;
  // The stored items have been read since Punchlist was turned on. Until then the empty list is
  // not an answer, so the list stays available and says it is loading.
  let loaded = false;
  // Turned on from the toolbar icon: start picking at once if the page has no items yet.
  let pickWhenEmpty = false;
  // The template copying uses ("" is the standard one), chosen in the template editor; it lasts
  // while Punchlist is on.
  let chosenTemplateId = "";
  // What the prompt panel shows: the template editor, or the text to copy by hand after the
  // browser refused the clipboard.
  let promptView: "templates" | "text" = "templates";
  let disposed = false;
  const bar = createBarCommands({
    ports,
    actionableItems: () =>
      refreshPage() || state.mode !== "idle" || !ports.alive() ? null : pageItems(),
    promptOf: (items) => {
      const chosen = templates.find(({ id }) => id === chosenTemplateId);
      const prompt = renderPrompt(items);
      return chosen === undefined ? prompt : renderPromptTemplate(chosen, { prompt, task: "" });
    },
    onCopyRefused: (ids) => {
      if (state.mode !== "idle") return;
      promptIds = ids === undefined ? null : new Set(ids);
      promptView = "text";
      dispatch({ type: "panel:open", panel: "prompt" });
      if (state.mode === "idle" && state.panel === "prompt") ui?.panel.revealPromptSource();
    },
    render: () => render(),
  });

  const session = createOverlaySession({
    window,
    ports,
    onShortcut: () => dispatch({ type: "pick:command" }),
    onItems: (value) => {
      loaded = true;
      readFailed = false;
      stored = storedItemsOf(value);
      session.refreshMarkers();
      const startPicking = pickWhenEmpty;
      pickWhenEmpty = false;
      if (refreshPage()) return;
      if (!startPicking || !startPickingOnEmptyPage()) render();
    },
    onReadFailed: () => {
      loaded = true;
      readFailed = true;
      pickWhenEmpty = false;
      render();
    },
    onTemplates: (value) => {
      const parsed = parseStoredTemplates(value);
      templates = parsed.ok ? parsed.value.templates : [];
      templatesFailed = !parsed.ok;
      // A template deleted elsewhere cannot stay chosen; an unreadable list is not a deletion.
      if (parsed.ok && !templates.some(({ id }) => id === chosenTemplateId)) chosenTemplateId = "";
      if (!refreshPage()) render();
    },
    onTemplatesFailed: () => {
      templatesFailed = true;
      render();
    },
    picked: () =>
      targets.liveElements(
        state.mode === "picking" || state.mode === "editing" ? state.picked : [],
      ),
    markers: () =>
      pageItems().map((item) => ({
        id: item.id,
        number: item.number,
        elements: liveElementsOf(document, item),
      })),
    picking: {
      pick,
      cancel: () => dispatch({ type: "pick:cancel" }),
      release: () => dispatch({ type: "pick:release" }),
      lost: dispose,
      routeChanged: checkPickingContext,
    },
  });

  function pageItems(): readonly Item[] {
    return pageItemsOf(stored, shownPage);
  }

  function openItem(id: string): void {
    if (refreshPage() || state.mode !== "idle") return;

    const item = pageItems().find((candidate) => candidate.id === id);
    if (item === undefined) return;

    const ids = item.elements.map((record) =>
      targets.idOfRecord(record, liveElementOf(document, record)),
    );
    selectionPage = shownPage;
    originalItem = item;
    dispatch({ type: "item:open", itemId: item.id, comment: item.comment, targets: ids });
  }

  function turnOn(): void {
    if (state.mode !== "off") return;

    // A single-page app may have moved on to another page while the form waited.
    shownUrl = document.URL;
    shownPage = pageOf(shownUrl);
    if (state.kept !== null && selectionPage?.route !== shownPage.route) {
      state = INITIAL_OVERLAY_STATE;
      selectionPage = null;
      originalItem = null;
    }
    dispatch({ type: "activate" });
  }

  function turnOff(): void {
    if (state.mode === "off") return;

    dispatch({ type: "deactivate" });
  }

  // Started from the toolbar icon on a page without items, picking begins at once.
  function startPickingOnEmptyPage(): boolean {
    if (state.mode !== "idle" || state.panel !== "closed" || !ports.alive()) return false;
    if (pageItems().length > 0) return false;

    dispatch({ type: "pick:command" });
    return true;
  }

  // Clearing always goes through, so no outline outlives the row that drew it.
  function spotlight(elements: readonly Element[]): void {
    if (elements.length > 0 && state.mode === "picking") return;
    ui?.highlight.spotlight(elements);
  }

  function spotlightItem(id: string | null): void {
    const item = id === null ? undefined : pageItems().find((candidate) => candidate.id === id);
    spotlight(item === undefined ? [] : liveElementsOf(document, item));
  }

  function canCopy(): boolean {
    if (refreshPage()) return false;
    if (state.mode === "editing") {
      return (
        selectionPage !== null &&
        selectionPage.key !== null &&
        selectionPage.route === shownPage.route &&
        state.picked.length > 0 &&
        !isBlankText(state.draft.comment)
      );
    }
    return state.mode === "idle" && state.panel === "prompt";
  }

  function openTemplates(): void {
    if (refreshPage() || state.mode !== "idle") return;
    promptView = "templates";
    dispatch({ type: "panel:open", panel: "prompt" });
  }

  const actions: UiActions = {
    ...createTemplateCommands(ports),
    pickCommand: () => dispatch({ type: "pick:command" }),
    finishPicking: () => dispatch({ type: "pick:release" }),
    copyPrompt: (ids) => bar.copyPrompt(ids),
    undoDelete: () => bar.undoDelete(),
    spotlightTarget: (target) => spotlight(target === null ? [] : targets.liveElements([target])),
    spotlightItem,
    openList: () => dispatch({ type: "panel:open", panel: "list" }),
    openTemplates,
    chooseTemplate: (id) => {
      chosenTemplateId = id;
      render();
    },
    turnOff,
    input: (comment) => dispatch({ type: "form:input", comment }),
    save: () => dispatch({ type: "form:save", requestId: ports.newId() }),
    discard: () => dispatch({ type: "form:discard" }),
    deleteItem: () => dispatch({ type: "form:delete" }),
    addElements: () => dispatch({ type: "pick:command" }),
    removeElement: (target) => dispatch({ type: "form:remove", target }),
    openItem,
    close: () => dispatch({ type: "panel:close" }),
    canCopy,
    copy: (text) => (canCopy() ? ports.copy(text) : Promise.resolve(false)),
    dismiss: () => dispatch({ type: state.mode === "editing" ? "form:dismiss" : "panel:close" }),
  };

  function render(): void {
    if (ui === null) return;

    const pageList = pageItems();
    const picked = state.mode === "picking" || state.mode === "editing" ? state.picked : [];
    ui.bar.show({
      picking: state.mode === "picking",
      pickedCount: picked.length,
      atLimit: state.mode === "picking" && state.notice === "limit",
      listAvailable: pageList.length > 0 || readFailed || !loaded,
      undoAvailable: bar.undoAvailable(),
      restoreFailed: bar.restoreFailed(),
      stale: !ports.alive(),
    });
    if (state.mode !== "picking") ui.highlight.show(null, targets.liveElements(picked));
    ui.panel.show(
      panelModelOf({
        state,
        items: pageList,
        promptIds,
        templates,
        templatesFailed,
        promptView,
        chosenTemplateId,
        rowOf: rows.rowOf,
        recordOf: (target) => targets.get(target)?.record,
        pageMoved: selectionPage !== null && selectionPage.route !== shownPage.route,
        owner: selectionPage?.key ?? null,
        deleteFailed,
        readFailed,
        loading: !loaded,
        undoAvailable: bar.undoAvailable(),
        restoreFailed: bar.restoreFailed(),
        found: (item) => liveElementsOf(document, item).length > 0,
      }),
    );
  }

  function refreshPage(): boolean {
    if (ui !== null && !ui.host.isConnected) {
      dispose();
      return true;
    }
    const url = document.URL;
    if (url === shownUrl) return false;

    shownUrl = url;
    const current = pageOf(url);
    if (current.route === shownPage.route) return false;

    shownPage = current;
    ui?.panel.resetReview();
    deleteFailed = false;
    pickWhenEmpty = false;
    bar.reset();
    session.refreshMarkers();
    if (state.mode === "picking") dispatch({ type: "pick:cancel" });
    // The templates belong to no page, so a long text being typed survives the route change.
    else if (state.mode === "idle" && state.panel === "prompt" && promptView === "text") {
      dispatch({ type: "panel:close" });
    } else render();
    return true;
  }

  function checkPickingContext(): boolean {
    if (state.mode === "picking" && !ports.alive()) {
      dispatch({ type: "pick:cancel" });
      return true;
    }
    return refreshPage();
  }

  // A picked element is described at once, so a page that replaces it before the save loses
  // nothing.
  function pick(element: Element, adding: boolean): boolean {
    if (refreshPage() || state.mode !== "picking") return false;

    if (adding) {
      // A repeated click in this gesture deselects the node. A snapshot from an earlier
      // gesture only matches by selector and fingerprint: the page may have reused its node.
      const before = state.before;
      const selected = state.picked.find(
        (id) => !before.includes(id) && targets.get(id)?.element === element,
      );
      if (selected !== undefined) {
        dispatch({ type: "pick:toggle", target: selected });
        return true;
      }
    }

    const record = recordOf(document, element);
    if (record === null) return false;

    const target = targets.idOf(element, record);
    const pickedCount = state.picked.length;
    dispatch({ type: adding ? "pick:toggle" : "pick:click", target });
    return !adding || (state.mode === "picking" && state.picked.length !== pickedCount);
  }

  // Page-facing parts go first; a call to the browser throws once the extension is gone.
  function tearDown(): void {
    ui?.panel.show({ kind: "closed" });
    ui?.remove();
    ui = null;
    stored = emptyItems();
    templates = [];
    templatesFailed = false;
    chosenTemplateId = "";
    promptView = "templates";
    deleteFailed = false;
    readFailed = false;
    loaded = false;
    pickWhenEmpty = false;
    bar.reset();
    session.stop();
  }

  function sync(): void {
    if (state.mode === "off") {
      tearDown();
      return;
    }

    const mounted = (ui ??= mountOverlayUi(document, actions));
    const panelOpen =
      state.mode === "editing" || (state.mode === "idle" && state.panel !== "closed");
    session.sync(mounted, {
      picking: state.mode === "picking",
      panelOpen,
      markers: state.mode === "idle",
      outlines: state.mode === "editing",
    });
    render();
  }

  function dispatch(event: OverlayEvent): void {
    if (disposed) return;

    const changed = refreshPage();
    if (disposed || (changed && event.type === "item:open")) return;
    if (
      selectionPage !== null &&
      (selectionPage.route !== shownPage.route || selectionPage.key === null) &&
      ((event.type === "pick:command" && state.mode !== "picking") ||
        event.type === "form:save" ||
        event.type === "form:delete")
    )
      return;

    const expected = originalItem;
    const page = (selectionPage ?? shownPage).key;
    const next = transition(state, event);
    if (state.mode === "idle" && next.state.mode === "picking") selectionPage = shownPage;
    state = next.state;
    if (state.mode !== "idle" || state.panel !== "prompt") promptIds = null;
    if (state.mode === "idle" && state.panel === "closed") ui?.panel.resetReview();

    if (state.mode === "idle" || (state.mode === "off" && state.kept === null)) {
      selectionPage = null;
      originalItem = null;
    }

    const retained = draftTargets(state);
    targets.retain(retained);
    rows.retain(retained);
    sync();
    for (const effect of next.effects) {
      const mounted = ui;
      const routeAtStart = shownPage;
      runEffect({
        effect,
        document,
        targets,
        ports,
        page,
        expected,
        answer: dispatch,
        onDeleted: (deleted) => {
          if (refreshPage() || ui !== mounted || shownPage !== routeAtStart) return;
          bar.offerUndo(deleted);
          render();
        },
        onDeleteFailed: () => {
          if (refreshPage() || ui !== mounted || shownPage !== routeAtStart) return;
          deleteFailed = true;
          render();
        },
      });
    }
  }

  function command(type: ContentCommandType): boolean {
    if (ui !== null && !ui.host.isConnected) dispose();
    if (disposed) return false;

    switch (type) {
      case "toggle":
        if (state.mode === "off") {
          pickWhenEmpty = true;
          turnOn();
        } else turnOff();
        return true;
      case "activate":
        turnOn();
        return true;
      case "deactivate":
        turnOff();
        return true;
      case "pick:start":
        turnOn();
        if (state.mode !== "picking") dispatch({ type: "pick:command" });
        return true;
      case "pick:cancel":
        if (state.mode === "picking") dispatch({ type: "pick:cancel" });
        return true;
    }
  }

  function dispose(): void {
    disposed = true;
    tearDown();
    targets.clear();
    rows.retain([]);
  }

  return { command, dispose };
}
