import { afterEach, describe, expect, it, vi } from "vitest";

import {
  button,
  click,
  fakePorts,
  pageButton,
  pickAndWrite,
  settle,
  shadow,
  start,
  stopOverlay,
} from "./overlay-harness.ts";

afterEach(() => {
  stopOverlay();
  vi.restoreAllMocks();
});

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function pickedBox(): HTMLElement | null {
  return shadow().querySelector<HTMLElement>(".box.picked");
}

// happy-dom lays nothing out, so the page element gets a box that the test moves by hand.
function movablePageButton(): (bounds: DOMRect) => void {
  const target = pageButton();
  const spy = vi.spyOn(target, "getBoundingClientRect");
  spy.mockReturnValue(new DOMRect(40, 60, 120, 32));
  return (bounds) => spy.mockReturnValue(bounds);
}

describe("outlines of picked elements while the form is open", () => {
  it("follow the element when the page scrolls", async () => {
    const move = movablePageButton();
    const target = document.querySelector("button");
    if (target === null) throw new Error("No page button");
    pickAndWrite(start(fakePorts()), target, "Текст");
    await settle();
    await nextFrame();
    expect(pickedBox()?.style.top).toBe("60px");

    move(new DOMRect(40, 10, 120, 32));
    window.dispatchEvent(new Event("scroll"));
    await nextFrame();

    expect(pickedBox()?.style.top).toBe("10px");
  });

  it("follow an element inside a scrolling container", async () => {
    const move = movablePageButton();
    const target = document.querySelector("button");
    if (target === null) throw new Error("No page button");
    pickAndWrite(start(fakePorts()), target, "Текст");
    await settle();
    await nextFrame();

    move(new DOMRect(40, -20, 120, 32));
    document.querySelector("main")?.dispatchEvent(new Event("scroll"));
    await nextFrame();

    expect(pickedBox()?.style.top).toBe("-20px");
  });

  it("leave out an element that the page hides while the form is open", async () => {
    const move = movablePageButton();
    const target = document.querySelector("button");
    if (target === null) throw new Error("No page button");
    pickAndWrite(start(fakePorts()), target, "Текст");
    await settle();
    await nextFrame();
    expect(pickedBox()).not.toBeNull();

    move(new DOMRect(0, 0, 0, 0));
    window.dispatchEvent(new Event("scroll"));
    await nextFrame();

    expect(pickedBox()).toBeNull();
  });

  it("stop following once the form is closed", async () => {
    const move = movablePageButton();
    const target = document.querySelector("button");
    if (target === null) throw new Error("No page button");
    pickAndWrite(start(fakePorts()), target, "Текст");
    await settle();
    click(button("Отменить"));
    await settle();
    await nextFrame();
    expect(pickedBox()).toBeNull();

    move(new DOMRect(40, 10, 120, 32));
    window.dispatchEvent(new Event("scroll"));
    await nextFrame();

    expect(pickedBox()).toBeNull();
  });
});
