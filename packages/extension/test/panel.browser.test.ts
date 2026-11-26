import type { BackgroundRequest } from "@punchlist/core";
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";

import { createOverlay, type Overlay } from "../src/content/overlay.ts";
import { HOST_SELECTOR } from "../src/content/overlay-ui.ts";
import type { OverlayPorts } from "../src/content/overlay-ports.ts";
import { shadow } from "./overlay-shadow.ts";

// The panel in real engines (D17, layer 3): a native modal dialog above the app's own modal,
// Escape that keeps a written comment, and focus inside the shadow root. happy-dom implements
// none of top layer, inertness or the cancel event.

const PORTS: OverlayPorts = {
  send: () => new Promise<boolean>(() => undefined),
  loadItems: async () => undefined,
  watchItems: () => () => undefined,
  copy: async () => true,
  newId: () => "request-1",
  alive: () => true,
};

let overlay: Overlay | null = null;
let stopTrap: AbortController | null = null;
const address = document.URL;

afterEach(() => {
  overlay?.dispose();
  overlay = null;
  stopTrap?.abort();
  stopTrap = null;
  document.body.replaceChildren();
  if (document.URL !== address) history.replaceState(null, "", address);
});

function part<Found extends Element>(selector: string): Found {
  const found = shadow().querySelector<Found>(selector);
  if (found === null) throw new Error(`No ${selector}`);
  return found;
}

// An app dialog opened with showModal that pulls focus back to itself in both ways modal
// libraries do: on its own focusout and on any focusin outside it.
function appModal(): HTMLButtonElement {
  const dialog = document.createElement("dialog");
  const pay = document.createElement("button");
  pay.textContent = "Оплатить";
  dialog.append(pay);
  stopTrap = new AbortController();
  const { signal } = stopTrap;
  dialog.addEventListener("focusout", () => queueMicrotask(() => pay.focus()), { signal });
  document.addEventListener(
    "focusin",
    (event) => {
      if (event.target instanceof Node && !dialog.contains(event.target)) pay.focus();
    },
    { signal },
  );
  document.body.append(dialog);
  dialog.showModal();
  return pay;
}

async function pickAndWrite(target: Element, comment: string): Promise<HTMLTextAreaElement> {
  overlay = createOverlay({ window, ports: PORTS });
  overlay.command("pick:start");
  await userEvent.click(target);

  const field = part<HTMLTextAreaElement>("textarea");
  if (comment !== "") await userEvent.keyboard(comment);
  return field;
}

describe("the panel in a real engine", () => {
  it("opens above an app modal and takes the focus from it (P-FORM-4)", async () => {
    const pay = appModal();
    const field = await pickAndWrite(pay, "Синяя");
    const dialog = part<HTMLDialogElement>("dialog");
    const box = dialog.getBoundingClientRect();

    expect(dialog.open).toBe(true);
    expect(shadow().activeElement).toBe(field);
    expect(field.value).toBe("Синяя");
    expect(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)).toBe(
      document.querySelector(HOST_SELECTOR),
    );
  });

  it("keeps a written comment open through Escape and says it is not saved (P-FORM-2)", async () => {
    history.replaceState(null, "", "/orders");
    const target = document.createElement("button");
    target.textContent = "Купить";
    document.body.append(target);
    const field = await pickAndWrite(target, "Синяя");

    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{Escape}");

    expect(part<HTMLDialogElement>("dialog").open).toBe(true);
    expect(field.isConnected).toBe(true);
    expect(field.value).toBe("Синяя");
    expect(part(".notice").textContent).toContain("не сохранён");
  });

  it("closes an empty form on Escape", async () => {
    const target = document.createElement("button");
    target.textContent = "Купить";
    document.body.append(target);
    await pickAndWrite(target, "");

    await userEvent.keyboard("{Escape}");

    expect(part<HTMLDialogElement>("dialog").open).toBe(false);
  });

  it("reopens with the draft when the browser closes the dialog directly", async () => {
    const target = document.createElement("button");
    target.textContent = "Купить";
    document.body.append(target);
    await pickAndWrite(target, "Синяя");
    const dialog = part<HTMLDialogElement>("dialog");

    dialog.close();

    await expect.poll(() => dialog.open).toBe(true);
    expect(part<HTMLTextAreaElement>("textarea").value).toBe("Синяя");
  });

  it("saves visible text and breadcrumbs without hidden content", async () => {
    history.replaceState(null, "", "/orders");
    document.body.innerHTML = `
      <style>
        .hidden { display: none }
        .transparent { opacity: 0; pointer-events: none }
        .concealed { visibility: hidden; pointer-events: none }
        .shown { visibility: visible }
      </style>
      <section class="hidden"><nav aria-label="Breadcrumb"><ol><li>hidden-nav</li></ol></nav></section>
      <nav class="concealed" aria-label="Breadcrumb"><ol><li>hidden-trail</li></ol></nav>
      <details><summary>More</summary><nav aria-label="Breadcrumb"><ol><li>hidden-disclosure</li></ol></nav></details>
      <canvas><nav aria-label="Breadcrumb"><ol><li>hidden-fallback</li></ol></nav></canvas>
      <div id="component"><nav aria-label="Breadcrumb"><ol><li>unassigned-crumb</li></ol></nav></div>
      <nav aria-label="Breadcrumb"><ol><li class="transparent">hidden-crumb</li><li>Заказы</li></ol></nav>
      <button>Купить<span class="hidden">hidden-text</span><span class="transparent">hidden-opacity</span><span class="concealed">hidden-visibility<span class="shown"> сейчас</span></span><span id="label">unassigned-text<span slot="unused">unassigned-label</span><span slot="shown" style="display:contents"> в магазине</span></span></button>
    `;
    document.querySelector("#component")?.attachShadow({ mode: "closed" });
    const label = document.querySelector("#label");
    if (label === null) throw new Error("No label host");
    label.attachShadow({ mode: "closed" }).innerHTML = '<slot name="shown"></slot>';
    const target = document.querySelector("button");
    if (target === null) throw new Error("No page button");
    const sent: BackgroundRequest[] = [];
    overlay = createOverlay({
      window,
      ports: {
        ...PORTS,
        send: async (request) => {
          sent.push(request);
          return true;
        },
      },
    });
    overlay.command("pick:start");
    await userEvent.click(target);
    await userEvent.keyboard("Текст");
    await userEvent.keyboard("{Control>}{Enter}{/Control}");

    expect(sent).toMatchObject([
      {
        type: "item:save",
        item: {
          elements: [{ tag: "button", text: "Купить сейчас в магазине", breadcrumbs: ["Заказы"] }],
        },
      },
    ]);
  });

  it("blocks page click handlers and the default action while picking, then restores them", async () => {
    const target = document.createElement("input");
    target.type = "checkbox";
    document.body.append(target);
    const reached: string[] = [];
    for (const type of ["pointerdown", "pointerup", "mousedown", "mouseup", "click"]) {
      target.addEventListener(type, (event) => reached.push(event.type));
    }
    overlay = createOverlay({ window, ports: PORTS });
    overlay.command("pick:start");

    await userEvent.click(target);
    expect(reached).toEqual([]);
    expect(target.checked).toBe(false);
    expect(part<HTMLDialogElement>("dialog").open).toBe(true);

    await userEvent.keyboard("{Escape}");
    overlay.command("pick:start");
    await userEvent.keyboard("{Escape}");
    expect(document.querySelector(HOST_SELECTOR)?.isConnected).toBe(true);
    await userEvent.click(target);

    expect(reached).toEqual(["pointerdown", "mousedown", "pointerup", "mouseup", "click"]);
    expect(target.checked).toBe(true);
    expect(part<HTMLDialogElement>("dialog").open).toBe(false);
  });
});
