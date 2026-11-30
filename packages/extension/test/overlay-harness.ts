import {
  type BackgroundRequest,
  type ElementRecord,
  type ItemInput,
  ITEMS_VERSION,
} from "@punchlist/core";

import { createOverlay, type Overlay } from "../src/content/overlay.ts";
import type { OverlayPorts } from "../src/content/overlay-ports.ts";
import { shadow } from "./overlay-shadow.ts";

export { shadow };

export interface FakePorts extends OverlayPorts {
  readonly sent: BackgroundRequest[];
  answer(saved: boolean): void;
  change(value: unknown): void;
  // The stored templates changed.
  changeTemplates(value: unknown): void;
  // The extension was reloaded or updated under the page.
  orphan(): void;
}

export function fakePorts(initial: unknown = undefined, templates: unknown = undefined): FakePorts {
  const sent: BackgroundRequest[] = [];
  const pending: ((saved: boolean) => void)[] = [];
  const listeners = new Set<(value: unknown) => void>();
  const templateListeners = new Set<(value: unknown) => void>();
  let next = 0;
  let alive = true;

  return {
    sent,
    send: (request) => {
      sent.push(request);
      return new Promise((resolve) => pending.push(resolve));
    },
    loadItems: async () => initial,
    loadTemplates: async () => templates,
    watchTemplates: (listener) => {
      templateListeners.add(listener);
      return () => templateListeners.delete(listener);
    },
    watchItems: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    copy: async () => true,
    newId: () => `request-${++next}`,
    alive: () => alive,
    answer: (saved) => pending.shift()?.(saved),
    change: (value) => {
      for (const listener of listeners) listener(value);
    },
    changeTemplates: (value) => {
      for (const listener of templateListeners) listener(value);
    },
    orphan: () => {
      alive = false;
    },
  };
}

// The same ports, but the clipboard refuses the first copy and takes the later ones: the way to
// the prompt text view, which the overlay shows only when copying from the list was refused.
export function refusingOnce<Ports extends OverlayPorts>(ports: Ports): Ports {
  let refused = false;
  return {
    ...ports,
    copy: async (text: string) => {
      if (refused) return ports.copy(text);
      refused = true;
      return false;
    },
  };
}

// Opens the list and copies from it, which the refusing ports turn into the prompt text view.
export async function openPromptText(): Promise<void> {
  button("Список").click();
  button("Скопировать").click();
  await settle();
}

export const STORED_RECORD: ElementRecord = {
  url: document.URL,
  pageTitle: "",
  breadcrumbs: [],
  tag: "button",
  text: "",
  components: [],
  selector: "#gone",
  rect: { x: 0, y: 0, width: 1, height: 1 },
  viewport: { width: 1, height: 1 },
  fingerprint: "f",
};

// A store with one item, "a", on the current page.
export function storeWithItem(
  comment: string,
  elements: readonly ElementRecord[] = [STORED_RECORD],
): unknown {
  const page = document.location.origin + document.location.pathname;
  const item = {
    id: "a",
    number: 1,
    comment,
    createdAt: "2026-11-26T10:00:00.000Z",
    elements,
  };
  return { version: ITEMS_VERSION, items: { [page]: [item] } };
}

let overlay: Overlay | null = null;

export function start(ports: OverlayPorts): Overlay {
  overlay = createOverlay({ window, ports });
  return overlay;
}

export function stopOverlay(): void {
  overlay?.dispose();
  overlay = null;
  document.body.replaceChildren();
}

export function panel(): HTMLDialogElement {
  const dialog = shadow().querySelector("dialog");
  if (dialog === null) throw new Error("No panel");
  return dialog;
}

export function field(): HTMLTextAreaElement {
  const found = panel().querySelector("textarea");
  if (found === null) throw new Error("No field");
  return found;
}

// A button by its text; an item row of the list matches by its title line alone.
export function button(text: string): HTMLButtonElement {
  const found = [...shadow().querySelectorAll("button")].find(
    (candidate) =>
      candidate.textContent === text ||
      candidate.querySelector(".item-title")?.textContent === text,
  );
  if (found === undefined) throw new Error(`No button ${text}`);
  return found;
}

// The icon that copies the prompt shown in the panel; it has a name but no text.
export function promptCopy(): HTMLButtonElement {
  const found = panel().querySelector<HTMLButtonElement>("button.copy-icon");
  if (found === null) throw new Error("No prompt copy icon");
  return found;
}

export function buttonTexts(): string[] {
  return [...shadow().querySelectorAll("button")].map((found) => found.textContent);
}

export function pageButton(): HTMLButtonElement {
  document.body.innerHTML = '<main><button data-testid="pay">Оплатить</button></main>';
  const found = document.querySelector("button");
  if (found === null) throw new Error("No page button");
  return found;
}

export function click(target: Element): void {
  target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
}

// Picks the element and types the comment the way a person would in happy-dom, where events
// carry no isTrusted flag.
export function pickAndWrite(shown: Overlay, target: Element, comment: string): void {
  shown.command("pick:start");
  click(target);
  field().value = comment;
  field().dispatchEvent(new Event("input", { bubbles: true }));
}

export function savedItem(ports: FakePorts, index = 0): ItemInput {
  const request = ports.sent[index];
  if (request?.type !== "item:save") throw new Error(`Request ${index} is not a save`);
  return request.item;
}

export async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}
