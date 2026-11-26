import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";

import { createOverlay, type Overlay } from "../src/content/overlay.ts";
import type { OverlayPorts } from "../src/content/overlay-ports.ts";
import { shadow } from "./overlay-shadow.ts";

// A click inside a frame goes to the frame's own window, never to the capture listeners of
// this one. Only real engines route pointer input into frames, so happy-dom proves nothing here.

const PORTS: OverlayPorts = {
  send: () => new Promise<boolean>(() => undefined),
  loadItems: async () => undefined,
  loadTemplates: async () => undefined,
  watchTemplates: () => () => {},
  watchItems: () => () => undefined,
  copy: async () => true,
  newId: () => "request-1",
  alive: () => true,
};

let overlay: Overlay | null = null;

afterEach(() => {
  overlay?.dispose();
  overlay = null;
  document.body.replaceChildren();
});

function frame(): HTMLIFrameElement {
  const element = document.createElement("iframe");
  element.style.cssText = "position: absolute; left: 20px; top: 20px; width: 300px; height: 200px;";
  document.body.append(element);
  return element;
}

describe("picking over a frame", () => {
  it("picks the frame when the user clicks inside it", async () => {
    const target = frame();
    overlay = createOverlay({ window, ports: PORTS });
    overlay.command("pick:start");

    // The shield lies over the frame, so Playwright must not wait for the frame to be clickable.
    await userEvent.click(target, { force: true });

    const panel = shadow().querySelector("dialog");
    expect(panel?.open).toBe(true);
    expect(shadow().textContent).toContain("<iframe>");
  });

  it("removes the shields once picking ends", async () => {
    frame();
    overlay = createOverlay({ window, ports: PORTS });
    overlay.command("pick:start");
    expect(shadow().querySelectorAll(".shield")).toHaveLength(1);

    overlay.command("pick:cancel");

    expect(shadow().querySelectorAll(".shield")).toHaveLength(0);
  });

  it("covers a frame that appears while the user picks", async () => {
    overlay = createOverlay({ window, ports: PORTS });
    overlay.command("pick:start");
    const target = frame();

    await expect.poll(() => shadow().querySelectorAll(".shield").length).toBe(1);
    await userEvent.click(target, { force: true });

    expect(shadow().querySelectorAll(".shield")).toHaveLength(0);
    expect(shadow().querySelector("dialog")?.open).toBe(true);
    expect(shadow().textContent).toContain("<iframe>");
  });

  it("covers a frame inside an open shadow root of the page", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const target = document.createElement("iframe");
    target.style.cssText = "display: block; width: 300px; height: 200px;";
    host.attachShadow({ mode: "open" }).append(target);
    overlay = createOverlay({ window, ports: PORTS });

    overlay.command("pick:start");
    expect(shadow().querySelectorAll(".shield")).toHaveLength(1);
    await userEvent.click(target, { force: true });

    expect(shadow().querySelector("dialog")?.open).toBe(true);
  });
});
