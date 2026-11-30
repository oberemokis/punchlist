import { fingerprintOf } from "@punchlist/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  button,
  fakePorts,
  pageButton,
  panel,
  shadow,
  start,
  STORED_RECORD,
  stopOverlay,
  storeWithItem,
} from "./overlay-harness.ts";

// What happens on its own after a while: Restore running out and a marked element going away.

afterEach(() => {
  stopOverlay();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const UNDO_MS = 6000;

const PAY_RECORD = {
  ...STORED_RECORD,
  selector: '[data-testid="pay"]',
  text: "Оплатить",
  fingerprint: fingerprintOf({ tag: "button", text: "Оплатить", components: [] }),
};

// happy-dom lays nothing out, so the page element gets a box of its own to count as shown.
function shownPageButton(): ReturnType<typeof vi.spyOn> {
  return vi
    .spyOn(pageButton(), "getBoundingClientRect")
    .mockReturnValue(new DOMRect(40, 60, 120, 32));
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

async function advance(milliseconds: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(milliseconds);
}

describe("Restore running out", () => {
  it("keeps focus in the list when Restore expires under it", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const ports = fakePorts(storeWithItem("Текст"));
    start(ports).command("activate");
    await advance(0);
    button("Список").click();
    button("1. Текст").click();
    button("Удалить").click();
    ports.answer(true);
    await advance(0);

    // The bar has its own Restore, hidden under the panel; this one is in the list.
    const restore = panel().querySelector<HTMLButtonElement>(".undo button");
    if (restore === null) throw new Error("No Restore in the list");
    restore.focus();
    expect(shadow().activeElement).toBe(restore);
    await advance(UNDO_MS);

    expect(panel().querySelector<HTMLElement>(".undo")?.hidden).toBe(true);
    expect(shadow().activeElement).toBe(button("Закрыть"));
  });

  it("keeps focus in the bar when Restore expires under it", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    shownPageButton();
    const ports = fakePorts(storeWithItem("Текст", [PAY_RECORD]));
    start(ports).command("activate");
    await advance(0);
    await vi.waitUntil(() => shadow().querySelector(".marker-badge"));
    shadow().querySelector<HTMLButtonElement>(".marker-badge")?.click();
    button("Удалить").click();
    ports.answer(true);
    await advance(0);

    const restore = button("Вернуть");
    expect(panel().open).toBe(false);
    restore.focus();
    await advance(UNDO_MS);

    expect(restore.hidden).toBe(true);
    expect(shadow().activeElement).toBe(button("Выбрать"));
  });
});

describe("a marked element going away", () => {
  it("drops the badge in the next frame once the element takes no room", async () => {
    const bounds = shownPageButton();
    start(fakePorts(storeWithItem("Текст", [PAY_RECORD]))).command("activate");
    await vi.waitUntil(() => shadow().querySelector(".marker-badge"));

    // Hidden without a change the observer sees, the way a :hover menu closes.
    bounds.mockReturnValue(new DOMRect(0, 0, 0, 0));
    window.dispatchEvent(new Event("scroll"));
    await nextFrame();
    await nextFrame();

    expect(shadow().querySelector(".marker-badge")).toBeNull();
  });
});
