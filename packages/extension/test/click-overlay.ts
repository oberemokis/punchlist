import { userEvent } from "vitest/browser";

import { HOST_SELECTOR } from "../src/content/overlay-ui.ts";

// Playwright cannot locate children of a closed root. Click their painted position.
export async function clickOverlay(element: Element): Promise<void> {
  const host = document.querySelector(HOST_SELECTOR);
  if (host === null) throw new Error("The overlay is not mounted");

  const target = element.getBoundingClientRect();
  const outer = host.getBoundingClientRect();
  await userEvent.click(host, {
    force: true,
    position: {
      x: target.left + target.width / 2 - outer.left,
      y: target.top + target.height / 2 - outer.top,
    },
  });
}
