import { describe, expect, it } from "vitest";

import { builder } from "../src/content/build.ts";
import { keyChipsOf } from "../src/content/key-chips.ts";

function render(text: string): HTMLElement {
  const host = document.createElement("span");
  host.append(...keyChipsOf(builder(document), text));
  return host;
}

describe("keyChipsOf", () => {
  it("wraps every named key in a chip and keeps the hint text unchanged", () => {
    const hint = "⌥P — выбрать элемент · Shift+клик — несколько";
    const host = render(hint);

    expect(host.textContent).toBe(hint);
    expect([...host.querySelectorAll("kbd")].map((chip) => chip.textContent)).toEqual([
      "⌥P",
      "Shift",
    ]);
  });

  it("finds keys of other platforms and at the edges of the text", () => {
    const host = render("Ctrl+↵ — сохранить · Esc");

    expect(host.textContent).toBe("Ctrl+↵ — сохранить · Esc");
    expect([...host.querySelectorAll("kbd")].map((chip) => chip.textContent)).toEqual([
      "Ctrl+↵",
      "Esc",
    ]);
  });

  it("leaves a hint without keys as plain text", () => {
    const host = render("Комментарий удалён.");

    expect(host.childNodes).toHaveLength(1);
    expect(host.querySelector("kbd")).toBeNull();
  });
});
