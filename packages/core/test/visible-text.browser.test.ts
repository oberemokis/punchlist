import { afterEach, expect, it } from "vitest";

import { visibleText } from "../src/visible-text.ts";
import { htmlPage, pick } from "./html.ts";

afterEach(() => {
  document.body.replaceChildren();
});

// happy-dom refuses to load an inline frame, so the frame's fallback text is checked in real
// engines only.
it("skips the fallback text of an inline frame", () => {
  const doc = htmlPage('<div id="target">A<iframe>frame</iframe></div>');

  expect(visibleText(pick(doc, "#target"))).toBe("A");
});

// A popover opens only in the live document, so this runs in real engines on the test page.
it("keeps the text of an open popover and skips a closed one", () => {
  const target = document.createElement("div");
  const open = document.createElement("div");
  const closed = document.createElement("div");
  open.popover = "auto";
  open.textContent = "Open";
  closed.popover = "auto";
  closed.textContent = "Closed";
  target.append("A ", open, closed);
  document.body.append(target);

  open.showPopover();

  expect(visibleText(target)).toBe("A Open");
});
