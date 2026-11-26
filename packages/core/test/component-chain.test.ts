import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { cleanComponentChain } from "../src/component-chain.ts";

describe("cleanComponentChain", () => {
  it("drops framework wrappers and providers", () => {
    expect(
      cleanComponentChain([
        "App",
        "RouterView",
        "ThemeProvider",
        "KeepAlive",
        "OrdersView",
        "Transition",
        "AuthContext",
        "OrdersTable",
        "UiButton",
      ]),
    ).toEqual(["App", "OrdersView", "OrdersTable", "UiButton"]);
  });

  it("unwraps names that helpers wrap", () => {
    expect(
      cleanComponentChain(["ForwardRef(UiButton)", "Memo(ForwardRef(Row))", "ForwardRef"]),
    ).toEqual(["UiButton", "Row", "ForwardRef"]);
  });

  it("drops host elements that a wrapper names", () => {
    expect(cleanComponentChain(["Styled(div)", "ForwardRef(h1)", "Styled(Card)"])).toEqual([
      "Card",
    ]);
  });

  it("drops what a wrapper leaves empty and unnamed components", () => {
    expect(cleanComponentChain(["Memo()", "Anonymous", "", "  "])).toEqual([]);
  });

  it("drops minified and invalid names", () => {
    expect(cleanComponentChain(["e", "Xt", "Cart", "1abc", "has space", "<Root>"])).toEqual([
      "Cart",
    ]);
  });

  it("keeps Vue file names and compound components", () => {
    expect(cleanComponentChain(["orders-table", "Tabs.List"])).toEqual([
      "orders-table",
      "Tabs.List",
    ]);
  });

  it("collapses repeats left after removal", () => {
    expect(cleanComponentChain(["Card", "Suspense", "Card", "Memo(Card)", "Title"])).toEqual([
      "Card",
      "Title",
    ]);
  });

  it("keeps a repeat that another component separates", () => {
    expect(cleanComponentChain(["Card", "List", "Card"])).toEqual(["Card", "List", "Card"]);
  });

  it("keeps a lower-case name that no wrapper names", () => {
    expect(cleanComponentChain(["sidebar"])).toEqual(["sidebar"]);
  });

  it("drops the per-site wrappers by exact name", () => {
    expect(cleanComponentChain(["AppShell", "LayoutSlot", "Page"], ["LayoutSlot", "page"])).toEqual(
      ["AppShell", "Page"],
    );
  });

  it("keeps the order and only names it was given, without repeats", () => {
    const name = fc.constantFrom("App", "Row", "Cell", "Suspense", "e", "Memo(Row)", "XProvider");
    fc.assert(
      fc.property(fc.array(name), (names) => {
        const chain = cleanComponentChain(names);
        const unwrapped = names.map((entry) => entry.replace(/^Memo\((.*)\)$/u, "$1"));

        expect(chain.every((entry, index) => entry !== chain[index - 1])).toBe(true);
        expect(chain.every((entry) => unwrapped.includes(entry))).toBe(true);
        expect(chain.every((entry) => ["App", "Row", "Cell"].includes(entry))).toBe(true);
      }),
    );
  });
});
