import { describe, expect, it } from "vitest";
import { isGeneratedToken } from "../src/generated-token.ts";

describe("isGeneratedToken", () => {
  it.each([
    ["css-1x2y3z", "class"],
    ["Button_primary__3xQ1z", "class"],
    ["Button_primary__aBcDe", "class"],
    ["_button_1a2b3_1", "class"],
    ["svelte-1abcd", "class"],
    ["«r5»", "id"],
    ["_r_7_", "id"],
    [":R1d:", "id"],
    ["radix-:R2l6:", "id"],
    ["«R1»", "id"],
    ["_R_1d_", "id"],
    ["_R_2l6H1_", "id"],
    ["ember123", "id"],
    ["mat-input-0", "id"],
  ] as const)("treats %j as a generated %s", (token, kind) => {
    expect(isGeneratedToken({ token, kind })).toBe(true);
  });

  it.each([
    ["btn", "class"],
    ["menu-item", "class"],
    ["card__title", "class"],
    ["form__label", "class"],
    ["product__price", "class"],
    ["md:hover:underline", "class"],
    ["dark:hover:text-white", "class"],
    ["site_header_nav_link", "class"],
    ["checkout", "id"],
    ["nav_bar_menu_link", "id"],
    ["form:username:input", "id"],
  ] as const)("treats %j as a meaningful %s", (token, kind) => {
    expect(isGeneratedToken({ token, kind })).toBe(false);
  });

  // Short counters without digits; ids such as :appr3: are caught anyway as a hash part.
  it.each(["_appR_1d_", ":appra:"])(
    "recognizes the React id %j with an app's identifierPrefix only through per-site patterns",
    (token) => {
      const extraPatterns = [/^_appR_[0-9a-v]+(?:H[0-9a-v]+)?_$/, /^:appr[0-9a-v]*:$/];

      expect(isGeneratedToken({ token, kind: "id" })).toBe(false);
      expect(isGeneratedToken({ token, kind: "id", extraPatterns })).toBe(true);
    },
  );

  it("ignores the global flag of per-site patterns between calls", () => {
    const extraPatterns = [/^ui-/g];
    expect(isGeneratedToken({ token: "ui-x", kind: "class", extraPatterns })).toBe(true);
    expect(isGeneratedToken({ token: "ui-x", kind: "class", extraPatterns })).toBe(true);
  });

  it("keeps numbers in utility classes but not in ids", () => {
    expect(isGeneratedToken({ token: "col-6", kind: "class" })).toBe(false);
    expect(isGeneratedToken({ token: "col-6", kind: "id" })).toBe(true);
  });
});
