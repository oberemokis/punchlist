import { describe, expect, it } from "vitest";

import { assertNever } from "../src/assert-never.ts";

// The values reach assertNever only from outside the type system, so the tests pass them as never.
function reach(value: unknown, subject: string): () => never {
  return () => assertNever(value as never, subject);
}

describe("assertNever", () => {
  it("names the type of an object and never prints its contents", () => {
    const change = { type: "item:save", item: { comment: "Пароль 12345 в поле" } };

    expect(reach(change, "item change")).toThrow("Unexpected item change: item:save");
    expect(reach(change, "item change")).not.toThrow(/Пароль/u);
  });

  it.each([
    ["phone", "Unexpected mask kind: phone"],
    [{ comment: "secret" }, "Unexpected mask kind: object"],
    [null, "Unexpected mask kind: object"],
    [10n, "Unexpected mask kind: bigint"],
  ])("describes %o without throwing on its own", (value, message) => {
    expect(reach(value, "mask kind")).toThrow(message);
  });

  it("survives a cyclic value", () => {
    const cyclic: Record<string, unknown> = {};
    cyclic["self"] = cyclic;

    expect(reach(cyclic, "overlay state")).toThrow("Unexpected overlay state: object");
  });
});
