import { afterEach, describe, expect, it, vi } from "vitest";

import { takePickKey } from "../src/userscript/pick-key.ts";
import { HOST_SELECTOR } from "../src/content/overlay-ui.ts";

afterEach(() => {
  document.body.replaceChildren();
});

function press(target: Element, init: KeyboardEventInit = { altKey: true, code: "KeyP" }) {
  const start = vi.fn();
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    composed: true,
    cancelable: true,
    ...init,
  });
  target.addEventListener("keydown", (keydown) => takePickKey(keydown as KeyboardEvent, start), {
    once: true,
  });
  target.dispatchEvent(event);
  return { start, event };
}

describe("the userscript's Alt+P", () => {
  it("starts picking and takes the key from the page", () => {
    const { start, event } = press(document.body);

    expect(start).toHaveBeenCalledOnce();
    expect(event.defaultPrevented).toBe(true);
  });

  it("ignores other keys", () => {
    expect(press(document.body, { altKey: false, code: "KeyP" }).start).not.toHaveBeenCalled();
    expect(press(document.body, { altKey: true, code: "KeyO" }).start).not.toHaveBeenCalled();
  });

  it("leaves keys typed into the overlay alone", () => {
    const host = document.createElement("div");
    host.setAttribute("data-punchlist-overlay", "");
    expect(host.matches(HOST_SELECTOR)).toBe(true);
    const field = document.createElement("textarea");
    host.append(field);
    document.body.append(host);

    const { start, event } = press(field);

    expect(start).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it.each(["input", "textarea", "select"])("leaves keys typed into a page %s alone", (tag) => {
    const field = document.createElement(tag);
    document.body.append(field);

    expect(press(field).start).not.toHaveBeenCalled();
  });

  it("leaves keys typed into an editable element alone", () => {
    const editor = document.createElement("div");
    editor.setAttribute("contenteditable", "true");
    document.body.append(editor);

    expect(press(editor).start).not.toHaveBeenCalled();
  });
});
