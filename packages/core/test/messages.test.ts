import { describe, expect, it } from "vitest";

import { parseBackgroundRequest } from "../src/background-request.ts";
import { CONTENT_COMMAND_TYPES, parseContentCommand } from "../src/content-command.ts";
import { envelope, MESSAGE_VERSION, openMessage } from "../src/message-envelope.ts";
import {
  COMPONENT_NAME_MAX_LENGTH,
  COMPONENT_NAMES_LIMIT,
  parseReaderMessage,
  REQUEST_ID_MAX_LENGTH,
} from "../src/reader-message.ts";
import { itemInput } from "./records.ts";

const PAGE = "https://shop.test/orders";
const TEMPLATE = { id: "t", name: "Мой", body: "{task}\n{prompt}" };

describe("openMessage", () => {
  it.each([
    ["a value that is not an object", "activate", ""],
    ["a message without a version", { type: "activate" }, "punchlist"],
    [
      "a message of another version",
      { type: "activate", punchlist: MESSAGE_VERSION + 1 },
      "punchlist",
    ],
    ["a message without a type", { punchlist: MESSAGE_VERSION }, "type"],
  ])("rejects %s", (_name, value, path) => {
    expect(openMessage(value)).toEqual({ ok: false, path });
  });

  it("opens what envelope wrapped", () => {
    const message = envelope({ type: "pick:start" });

    expect(openMessage(message)).toEqual({
      ok: true,
      value: { type: "pick:start", fields: message },
    });
  });
});

describe("parseContentCommand", () => {
  it.each(CONTENT_COMMAND_TYPES)("accepts %s and drops other fields", (type) => {
    expect(parseContentCommand({ ...envelope({ type }), extra: 1 })).toEqual({
      ok: true,
      value: envelope({ type }),
    });
  });

  it("rejects a type it does not know", () => {
    expect(parseContentCommand(envelope({ type: "item:save" }))).toEqual({
      ok: false,
      path: "type",
    });
  });
});

describe("parseBackgroundRequest", () => {
  it.each([
    { type: "item:save", pageKey: PAGE, item: itemInput("a") },
    { type: "item:delete", pageKey: PAGE, id: "a" },
    { type: "items:clear", scope: "page", pageKey: PAGE },
    { type: "items:clear", scope: "all" },
    { type: "shot:request", rect: { x: 1, y: 2, width: 3, height: 4 } },
    { type: "template:save", template: TEMPLATE },
    { type: "template:save", template: TEMPLATE, expected: { ...TEMPLATE, name: "Старый" } },
    { type: "template:delete", expected: TEMPLATE },
  ] as const)("accepts $type", (request) => {
    expect(parseBackgroundRequest(envelope(request))).toEqual({
      ok: true,
      value: envelope(request),
    });
  });

  it("builds a fresh request without the fields a sender added", () => {
    const sent = {
      ...envelope({ type: "items:clear", scope: "all", pageKey: PAGE }),
      item: itemInput("a"),
    };

    expect(parseBackgroundRequest(sent)).toEqual({
      ok: true,
      value: envelope({ type: "items:clear", scope: "all" }),
    });
  });

  it.each([
    ["an unknown type", { type: "items:drop" }, "type"],
    ["a save without a page", { type: "item:save", item: itemInput("a") }, "pageKey"],
    [
      "a save with a blank comment",
      { type: "item:save", pageKey: PAGE, item: itemInput("a", " ") },
      "item.comment",
    ],
    ["a delete with a blank id", { type: "item:delete", pageKey: PAGE, id: "" }, "id"],
    ["a delete without a page", { type: "item:delete", id: "a" }, "pageKey"],
    ["a clear of an unknown scope", { type: "items:clear", scope: "site" }, "scope"],
    ["a page clear without a page", { type: "items:clear", scope: "page" }, "pageKey"],
    [
      "a template save without a placeholder",
      { type: "template:save", template: { ...TEMPLATE, body: "Только задача" } },
      "template.body",
    ],
    [
      "a template save with a blank name",
      { type: "template:save", template: { ...TEMPLATE, name: " " } },
      "template.name",
    ],
    [
      "a template save expecting another template",
      { type: "template:save", template: TEMPLATE, expected: { ...TEMPLATE, id: "other" } },
      "expected.id",
    ],
    [
      "a template save with a broken version to compare with",
      { type: "template:save", template: TEMPLATE, expected: { id: "t" } },
      "expected.name",
    ],
    ["a template delete without the version it removes", { type: "template:delete" }, "expected"],
    [
      "a shot of a negative height",
      { type: "shot:request", rect: { x: 0, y: 0, width: 1, height: -1 } },
      "rect.height",
    ],
  ])("rejects %s and names the field", (_name, body, path) => {
    expect(parseBackgroundRequest(envelope(body))).toEqual({ ok: false, path });
  });

  it("rejects a message of another version", () => {
    const request = { type: "items:clear", scope: "all", punchlist: MESSAGE_VERSION + 1 };

    expect(parseBackgroundRequest(request)).toEqual({ ok: false, path: "punchlist" });
  });
});

describe("parseReaderMessage", () => {
  it("accepts a request and a reply", () => {
    const request = envelope({ type: "components:request", requestId: "r1" });
    const reply = envelope({
      type: "components:reply",
      requestId: "r1",
      names: ["App", "UiButton"],
    });

    expect(parseReaderMessage(request)).toEqual({ ok: true, value: request });
    expect(parseReaderMessage(reply)).toEqual({ ok: true, value: reply });
  });

  it("drops names a page script put on a request", () => {
    const forged = { ...envelope({ type: "components:request", requestId: "r1" }), names: ["X"] };

    expect(parseReaderMessage(forged)).toEqual({
      ok: true,
      value: envelope({ type: "components:request", requestId: "r1" }),
    });
  });

  it("accepts names at every bound", () => {
    const names = Array.from({ length: COMPONENT_NAMES_LIMIT }, () =>
      "N".repeat(COMPONENT_NAME_MAX_LENGTH),
    );
    const reply = envelope({
      type: "components:reply",
      requestId: "r".repeat(REQUEST_ID_MAX_LENGTH),
      names,
    });

    expect(parseReaderMessage(reply)).toEqual({ ok: true, value: reply });
  });

  it.each([
    ["another message type", { type: "activate", requestId: "r1" }, "type"],
    ["a blank request id", { type: "components:request", requestId: " " }, "requestId"],
    [
      "a request id over the bound",
      { type: "components:request", requestId: "r".repeat(REQUEST_ID_MAX_LENGTH + 1) },
      "requestId",
    ],
    ["a reply without names", { type: "components:reply", requestId: "r1" }, "names"],
    [
      "a reply with too many names",
      {
        type: "components:reply",
        requestId: "r1",
        names: Array.from({ length: COMPONENT_NAMES_LIMIT + 1 }, () => "App"),
      },
      "names",
    ],
    [
      "a name over the bound",
      {
        type: "components:reply",
        requestId: "r1",
        names: ["App", "N".repeat(COMPONENT_NAME_MAX_LENGTH + 1)],
      },
      "names[1]",
    ],
    [
      "a name that is not a string",
      { type: "components:reply", requestId: "r1", names: [1] },
      "names[0]",
    ],
  ])("rejects %s and names the field", (_name, body, path) => {
    expect(parseReaderMessage(envelope(body))).toEqual({ ok: false, path });
  });

  it("rejects a huge request id from the page that is mostly blank", () => {
    const requestId = `a${" ".repeat(100_000)}a`;

    expect(parseReaderMessage(envelope({ type: "components:request", requestId }))).toEqual({
      ok: false,
      path: "requestId",
    });
  });
});
