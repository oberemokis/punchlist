import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { maskText } from "../src/mask-text.ts";

const JWT =
  "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U";

describe("maskText", () => {
  it.each([
    ["Пишите на anna.petrova+orders@example.com", "Пишите на [email]"],
    ["почта: иван@пример.рф.", "почта: [email]."],
    ["Карта 4111 1111 1111 1111", "Карта [card]"],
    ["Карта 4111-1111-1111-1111, срок 12/26", "Карта [card], срок 12/26"],
    ["4111111111111111", "[card]"],
    ["Карта 4111 1111 1111 1111 12/26", "Карта [card] 12/26"],
    ["Amex 3782 822463 10005", "Amex [card]"],
    ["Звоните +7 (999) 123-45-67", "Звоните [phone]"],
    ["8 999 123 45 67", "[phone]"],
    ["89991234567", "[phone]"],
    ["(495) 123-45-67", "[phone]"],
    ["+44 20 7946 0958", "[phone]"],
    [`Bearer ${JWT}`, "Bearer [jwt]"],
    ["a@b.co4111111111111111", "[email][card]"],
    ["Карта 4111\u00a01111\u00a01111\u00a01111", "Карта [card]"],
    ["Карта 4111\u20091111\u20091111\u20091111", "Карта [card]"],
    ["Карта 4111\u202f1111\u202f1111\u202f1111", "Карта [card]"],
    ["num_4111111111111111", "num_[card]"],
    ["Visa4111111111111111", "Visa[card]"],
    ["/cc_4111111111111111", "/cc_[card]"],
    ["Мир 2200 0000 0000 0004", "Мир [card]"],
    ["+7 999 123 45 67, +7 999 765 43 21", "[phone], [phone]"],
    ["+7 (999) 123-45-67 или 8 999 123 45 67", "[phone] или [phone]"],
    ["+1.555.123.4567", "[phone]"],
    ["+7\u00a0999\u00a0123\u00a045\u00a067", "[phone]"],
    ["тел.+79991234567", "тел.[phone]"],
    ["(89991234567)", "([phone])"],
    [`id_${JWT}`, "id_[jwt]"],
    [`${JWT}.part4.part5`, "[jwt]"],
    ["Humo 9860 0000 0000 0000", "Humo [card]"],
    ["Uzcard 8600 1234 5678 9012", "Uzcard [card]"],
    ["UnionPay 8171 9999 0000 0000", "UnionPay [card]"],
    ["Карта 4111\u20111111\u20111111\u20111111", "Карта [card]"],
    ["+7 (999) 123\u201345\u201367", "[phone]"],
    ["+7 (999) 123\u201145\u201167", "[phone]"],
    ["8\u2010999\u2010123\u201045\u201067", "[phone]"],
    ["2221000000000009", "[card]"],
    ["Diners 3056 930902 5904", "Diners [card]"],
    ["Amex 3400 000000 00009", "Amex [card]"],
    ["4222222222222", "[card]"],
    ["4000 0000 0000 0002 002", "[card]"],
    ["4111\u20121111\u20121111\u20121111", "[card]"],
    ["+7(999)123-45-67", "[phone]"],
    ["(8152) 12-34-56", "[phone]"],
    ["(12) 3456-7890", "[phone]"],
    ["+123456789012345", "[phone]"],
    ["+7 (81531) 2-34-56", "[phone]"],
    ["8 (81531) 2-34-56", "[phone]"],
    ["eyJhbGciOiJkaXIifQ..aXY.Y3Q.dGFn", "[jwt]"],
  ])("masks %j", (text, expected) => {
    expect(maskText(text)).toBe(expected);
  });

  it.each([
    "Заказ 4111 1111 1111 1112",
    "Дата 2026-11-26 14:30",
    "Версия 1.2.3",
    "555-123-4567",
    "id 1234567890",
    "Сумма 1 200 000 ₽",
    "user@localhost",
    "eyJ alone",
    "anna.petrova",
    "Снежинка 1863907182948173828",
    "Время 1732612345675",
    "2024-01-15 2024-02-20 2024-03-11",
    "1 2 3 4 5 6 7 8 9 10 11 12 13 14 15",
    "logo@2x.png",
    "logo@1.5x.webp",
    "+4111111111111111",
    "+79991234567890123",
    "a+79991234567",
    "2723990000000004",
    "7000000000000005",
    "2000000000000006",
    "411111111117",
    "41 11 11 11 11 11 11 11",
    "4111.1111.1111.1111",
    "4111/1111/1111/1111",
    "(4) 123-456-789",
    "(123456) 12-34-56",
    "+123456789",
    "(495 123) 45-67",
    "+7 999) 123-45-67",
    "abceyJhbGciOiJIUzI1NiJ9.eyJ.x",
    "eyJ.a.b",
    "x@y.z",
    "Тел89991234567",
  ])("leaves %j", (text) => {
    expect(maskText(text)).toBe(text);
  });

  it("masks only the requested kinds", () => {
    expect(maskText("a@example.com +7 999 123 45 67", ["email"])).toBe("[email] +7 999 123 45 67");
  });

  it("is idempotent", () => {
    const pieces = fc.constantFrom(
      "a@example.com",
      "4111 1111 1111 1111",
      "+7 999 123 45 67",
      JWT,
      " ",
      "-",
      "+",
      "x",
      "@",
      "(",
      ")",
      ".",
    );
    const text = fc.oneof(
      fc.array(pieces).map((parts) => parts.join("")),
      fc.string(),
    );

    fc.assert(
      fc.property(text, fc.nat(9), (prefix, digit) => {
        const input = `${prefix}${digit}`;
        expect(maskText(maskText(input))).toBe(maskText(input));
      }),
    );
  });

  it("masks long runs of cards and phones in linear time", () => {
    const cards = maskText("4111 1111 1111 1111 ".repeat(20_000));
    const phones = maskText("+7 999 123 45 67 ".repeat(20_000));

    expect(cards).not.toMatch(/\d/u);
    expect(phones).not.toMatch(/\d/u);
  });

  it("never leaves a phone number it masked", () => {
    fc.assert(
      fc.property(fc.string(), fc.string(), (before, after) => {
        const masked = maskText(`${before} +7 999 123 45 67 ${after}`);
        expect(masked).not.toContain("999 123 45 67");
      }),
    );
  });

  it("never leaves a card number it masked", () => {
    fc.assert(
      fc.property(fc.string(), fc.string(), (before, after) => {
        const masked = maskText(`${before} 4111 1111 1111 1111 ${after}`);
        expect(masked).not.toContain("4111 1111 1111 1111");
      }),
    );
  });
});
