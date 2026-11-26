import { describe, expect, it } from "vitest";

import { findBreadcrumbs } from "../src/breadcrumbs.ts";
import { htmlPage } from "./html.ts";

describe("findBreadcrumbs", () => {
  it("reads list items of a nav labelled as breadcrumbs, in any case", () => {
    const doc = htmlPage(
      '<nav aria-label="Main"><ul><li>Home</li></ul></nav>' +
        '<nav aria-label="Site Breadcrumbs"><ol><li><a href="/">Orders</a></li><li aria-hidden="true">›</li><li>Order 15</li></ol></nav>',
    );

    expect(findBreadcrumbs(doc)).toEqual({ ok: true, crumbs: ["Orders", "Order 15"] });
  });

  it("reads links when the container has no list", () => {
    const doc = htmlPage('<nav aria-label="breadcrumb"><a>Home</a> / <a>Profile</a></nav>');

    expect(findBreadcrumbs(doc)).toEqual({ ok: true, crumbs: ["Home", "Profile"] });
  });

  it("takes only the innermost list items", () => {
    const doc = htmlPage(
      '<nav aria-label="breadcrumb"><ul><li>Shop<ul><li>Shoes</li></ul></li></ul></nav>',
    );

    expect(findBreadcrumbs(doc)).toEqual({ ok: true, crumbs: ["Shoes"] });
  });

  it("uses the per-site selector instead of the default", () => {
    const doc = htmlPage(
      '<nav aria-label="breadcrumb"><li>Wrong</li></nav><div class="crumbs"><li>Billing</li></div>',
    );

    expect(findBreadcrumbs(doc, { selector: ".crumbs" })).toEqual({
      ok: true,
      crumbs: ["Billing"],
    });
  });

  it("returns no crumbs when the page has none", () => {
    expect(findBreadcrumbs(htmlPage("<p>Text</p>"))).toEqual({ ok: true, crumbs: [] });
    expect(findBreadcrumbs(htmlPage("<p>Text</p>"), { selector: ".crumbs" })).toEqual({
      ok: true,
      crumbs: [],
    });
  });

  it("rejects an invalid per-site selector", () => {
    expect(findBreadcrumbs(htmlPage(""), { selector: "nav[" })).toEqual({
      ok: false,
      reason: "invalid-selector",
    });
  });

  it("masks personal data in crumbs", () => {
    const doc = htmlPage(
      '<nav aria-label="breadcrumb"><li>Users</li><li>ann@example.com</li></nav>',
    );

    expect(findBreadcrumbs(doc)).toEqual({ ok: true, crumbs: ["Users", "[email]"] });
  });

  it("keeps personal data in crumbs when masking is off for the site", () => {
    const doc = htmlPage('<nav aria-label="breadcrumb"><li>ann@example.com</li></nav>');

    expect(findBreadcrumbs(doc, { maskKinds: [] })).toEqual({
      ok: true,
      crumbs: ["ann@example.com"],
    });
  });

  it("skips a hidden trail and hidden items", () => {
    const doc = htmlPage(
      '<nav aria-label="Breadcrumb" hidden><ol><li>Hidden</li></ol></nav>' +
        '<div hidden><nav aria-label="breadcrumb"><ol><li>Also hidden</li></ol></nav></div>' +
        '<nav aria-label="breadcrumb"><ol><li>Home</li><li hidden>Secret</li><li>Shop</li></ol></nav>',
    );

    expect(findBreadcrumbs(doc)).toEqual({ ok: true, crumbs: ["Home", "Shop"] });
  });

  it("skips a hidden list inside a shown trail", () => {
    const doc = htmlPage(
      '<nav aria-label="breadcrumb"><ol hidden><li>Mobile</li></ol><ol><li>Home</li></ol></nav>',
    );

    expect(findBreadcrumbs(doc)).toEqual({ ok: true, crumbs: ["Home"] });
  });

  it("takes the first shown match of the per-site selector", () => {
    const doc = htmlPage(
      '<div class="crumbs" hidden><li>Mobile</li></div><div class="crumbs"><li>Desktop</li></div>',
    );

    expect(findBreadcrumbs(doc, { selector: ".crumbs" })).toEqual({
      ok: true,
      crumbs: ["Desktop"],
    });
  });
});
