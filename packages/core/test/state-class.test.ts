import { describe, expect, it } from "vitest";
import { isStateClass } from "../src/state-class.ts";

describe("isStateClass", () => {
  it.each([
    "active",
    "Active",
    "is-open",
    "has-error",
    "button--active",
    "router-link-active",
    "fade-enter-from",
    "show",
    "ng-untouched",
    "ng-dirty",
  ])("treats %j as a state class", (token) => {
    expect(isStateClass(token)).toBe(true);
  });

  it.each(["btn", "menu-item", "order-row", "visually-hidden-label", "card__title"])(
    "treats %j as what the element is",
    (token) => {
      expect(isStateClass(token)).toBe(false);
    },
  );

  it("adds per-site patterns and ignores their global flag between calls", () => {
    const patterns = [/^tab-selected$/g];
    expect(isStateClass("tab-selected", patterns)).toBe(true);
    expect(isStateClass("tab-selected", patterns)).toBe(true);
    expect(isStateClass("tab-selected")).toBe(false);
  });
});
