import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { redactUrl } from "../src/redact-url.ts";

function redacted(url: string, options?: Parameters<typeof redactUrl>[1]): string {
  const result = redactUrl(url, options);
  if (!result.ok) {
    throw new Error(`Expected ${url} to redact, got ${result.reason}`);
  }

  return result.url;
}

describe("redactUrl", () => {
  it.each([
    [
      "https://shop.test/orders?page=2&token=abc123",
      "https://shop.test/orders?page=2&token=[redacted]",
    ],
    ["https://shop.test/cb?code=xyz&state=1", "https://shop.test/cb?code=[redacted]&state=1"],
    [
      "https://shop.test/?access_token=a&apiKey=b",
      "https://shop.test/?access_token=[redacted]&apiKey=[redacted]",
    ],
    ["https://shop.test/?token=", "https://shop.test/?token="],
    ["https://shop.test/?token", "https://shop.test/?token"],
    ["https://anna:secret@shop.test/a", "https://shop.test/a"],
    ["https://shop.test/a#section-2", "https://shop.test/a"],
    [
      "https://shop.test/#/orders/12?token=t&tab=info",
      "https://shop.test/#/orders/12?token=[redacted]&tab=info",
    ],
    ["https://shop.test/#!/orders", "https://shop.test/#!/orders"],
    ["https://shop.test/users/anna%40example.com/edit", "https://shop.test/users/[email]/edit"],
    ["https://shop.test/?email=anna%40example.com", "https://shop.test/?email=[email]"],
    ["https://shop.test/?card=4111+1111+1111+1111", "https://shop.test/?card=[card]"],
    ["https://shop.test/?to=a%40b.co%20and%20c", "https://shop.test/?to=[email]%20and%20c"],
    ["https://shop.test/?phone=%2B79991234567", "https://shop.test/?phone=%2B79991234567"],
    ["https://shop.test/?bad=%E0%A4%A&mail=a@b.co", "https://shop.test/?bad=%E0%A4%A&mail=[email]"],
    ["https://SHOP.test:8080/a b", "https://shop.test:8080/a%20b"],
    [
      "https://shop.test/login?returnUrl=%2Fconfirm%3Ftoken%3Dabc123",
      "https://shop.test/login?returnUrl=%2Fconfirm%3Ftoken%3D[redacted]",
    ],
    [
      "https://shop.test/login?next=/confirm?token=abc123&tab=1",
      "https://shop.test/login?next=%2Fconfirm%3Ftoken%3D[redacted]&tab=1",
    ],
    [
      "https://shop.test/?redirect_uri=https%3A%2F%2Fapp.test%2Fcb%3Fcode%3Dxyz789",
      "https://shop.test/?redirect_uri=https%3A%2F%2Fapp.test%2Fcb%3Fcode%3D[redacted]",
    ],
    [
      "https://shop.test/?back=https%3A%2F%2Fanna%3Apw%40app.test%2Fcb",
      "https://shop.test/?back=https%3A%2F%2Fapp.test%2Fcb",
    ],
    [
      "https://shop.test/#/access_token=abc&token_type=Bearer",
      "https://shop.test/#/access_token=[redacted]&token_type=[redacted]",
    ],
    [
      "https://shop.test/cart;jsessionid=A1B2?x=1",
      "https://shop.test/cart;jsessionid=[redacted]?x=1",
    ],
    ["https://shop.test/reset/token=abc", "https://shop.test/reset/token=[redacted]"],
    ["https://shop.test/#/a?b=1#token=zzz", "https://shop.test/#/a?b=1"],
    ["https://shop.test/?x=1;token=2", "https://shop.test/?x=1;token=[redacted]"],
    ["https://shop.test/?anna@example.com=1", "https://shop.test/?[email]=1"],
    ["https://shop.test/?q=%E0x%40y.com", "https://shop.test/?q=[email]"],
    ["https://shop.test/?q=a+b&page=2", "https://shop.test/?q=a+b&page=2"],
    [
      "https://shop.test/login?returnUrl=%252Fconfirm%253Ftoken%253Dabc123",
      "https://shop.test/login?returnUrl=%252Fconfirm%253Ftoken%253D[redacted]",
    ],
    [
      "https://shop.test/login?returnUrl=%25252Fconfirm%25253Ftoken%25253Dabc123",
      "https://shop.test/login?returnUrl=%25252Fconfirm%25253Ftoken%25253D[redacted]",
    ],
    ["https://shop.test/?q=50%253D", "https://shop.test/?q=50%253D"],
    ["https://shop.test/?q=a%252Fb", "https://shop.test/?q=a%252Fb"],
    [
      "https://shop.test/?next=https%253A%252F%252Fanna%253Ap4ss%2540app.test%252Fx",
      "https://shop.test/?next=https%253A%252F%252Fapp.test%252Fx",
    ],
    [
      "https://shop.test/?next=%252Fu%252Fanna%2540example.com",
      "https://shop.test/?next=%252Fu%252F[email]",
    ],
    [
      "https://shop.test/?redirect=/reset/pin=1234",
      "https://shop.test/?redirect=%2Freset%2Fpin%3D[redacted]",
    ],
    ["https://shop.test/v/eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc", "https://shop.test/v/[jwt]"],
    ["https://shop.test/?a%40b.co", "https://shop.test/?[email]"],
    ["https://shop.test/?user%5Bpassword%5D=x", "https://shop.test/?user%5Bpassword%5D=[redacted]"],
    ["https://shop.test/?q=a%E0%40b.co", "https://shop.test/?q=[email]"],
    [
      "https://shop.test/?next=https%3A%2F%2Fapp.test%2Fcb%23code%3Dxyz",
      "https://shop.test/?next=https%3A%2F%2Fapp.test%2Fcb%23code%3D[redacted]",
    ],
    [
      "https://shop.test/go/https%3A%2F%2Fapp.test%2Fcb%3Ftoken%3Dabc",
      "https://shop.test/go/https%3A%2F%2Fapp.test%2Fcb%3Ftoken%3D[redacted]",
    ],
    [
      "https://shop.test/?returnUrl=%2525252Fconfirm%2525253Ftoken%2525253Dabc",
      "https://shop.test/?returnUrl=%2525252Fconfirm%2525253Ftoken%2525253D[redacted]",
    ],
    ["https://shop.test/?q=anna%2540example.com", "https://shop.test/?q=[email]"],
    [
      "https://shop.test/cart%3Bjsessionid%3DA1",
      "https://shop.test/cart%3Bjsessionid%3D[redacted]",
    ],
    ["https://shop.test/#!/x?token=1#y", "https://shop.test/#!/x?token=[redacted]"],
    ["https://shop.test/?TOKEN=abc", "https://shop.test/?TOKEN=[redacted]"],
  ])("redacts %s", (url, expected) => {
    expect(redacted(url)).toBe(expected);
  });

  it("adds per-site parameter names", () => {
    expect(redacted("https://shop.test/?promo_ref=1")).toBe("https://shop.test/?promo_ref=1");
    expect(redacted("https://shop.test/?promo_ref=1", { extraParameters: ["promo_ref"] })).toBe(
      "https://shop.test/?promo_ref=[redacted]",
    );
  });

  it("keeps values unmasked when the site turns masking off, but still redacts secrets", () => {
    expect(redacted("https://shop.test/u/a%40b.co?token=1&m=a%40b.co", { maskValues: false })).toBe(
      "https://shop.test/u/a%40b.co?token=[redacted]&m=a%40b.co",
    );
    expect(redacted("https://shop.test/?next=%2Fa%3Ftoken%3D1", { maskValues: false })).toBe(
      "https://shop.test/?next=%2Fa%3Ftoken%3D[redacted]",
    );
  });

  it.each([
    ["not a url", "invalid-url"],
    ["/relative/path", "invalid-url"],
    ["ftp://shop.test/file", "unsupported-scheme"],
    ["data:text/plain,hi", "unsupported-scheme"],
  ])("rejects %j", (url, reason) => {
    expect(redactUrl(url)).toEqual({ ok: false, reason });
  });

  const name = fc.oneof(
    fc.constantFrom("token", "access_token", "password", "apiKey", "sessionid", "X-Amz-Signature"),
    fc.constantFrom("page", "sort", "q", "tab"),
  );
  const value = fc.stringMatching(/^[a-z0-9]{1,12}$/);
  const query = fc.array(fc.tuple(name, value), { maxLength: 6 });
  const fragment = fc.constantFrom("", "#top", "#/route", "#/route?token=zz9secret");

  it("never keeps the value of a secret parameter and is idempotent", () => {
    fc.assert(
      fc.property(query, fragment, (pairs, hash) => {
        const search = pairs.map(([key, raw]) => `${key}=SECRET${raw}`).join("&");
        const url = `https://shop.test/p?${search}${hash}`;
        const once = redacted(url);
        const secretNames = new Set([
          "token",
          "access_token",
          "password",
          "apiKey",
          "sessionid",
          "X-Amz-Signature",
        ]);

        for (const [key, raw] of pairs) {
          expect(once.includes(`${key}=SECRET${raw}`)).toBe(!secretNames.has(key));
        }
        expect(once).not.toContain("zz9secret");
        expect(redacted(once)).toBe(once);
      }),
    );
  });

  it("never keeps a secret value, whatever it holds and however deeply it is nested", () => {
    const secretName = fc.constantFrom("token", "jsessionid", "_csrf", "SAMLResponse", "code");
    const nest = (query: string): string =>
      `next=${encodeURIComponent(`https://app.test/cb?${query}`)}`;

    fc.assert(
      fc.property(
        secretName,
        fc.string(),
        fc.integer({ min: 0, max: 3 }),
        fc.constantFrom("&", ";"),
        (key, raw, depth, separator) => {
          let query = `page=1${separator}${key}=MARK${encodeURIComponent(raw)}`;
          for (let level = 0; level < depth; level += 1) {
            query = nest(query);
          }

          const once = redacted(`https://shop.test/p?${query}`);
          expect(once).not.toContain("MARK");
          expect(redacted(once)).toBe(once);
        },
      ),
    );
  });

  it("never keeps a secret value in a return URL encoded up to three times", () => {
    fc.assert(
      fc.property(
        fc.constantFrom("token", "pin", "code", "access_token"),
        fc.string(),
        fc.integer({ min: 1, max: 3 }),
        (key, raw, times) => {
          let nested = `/confirm?${key}=MARK${encodeURIComponent(raw)}`;
          for (let count = 0; count < times; count += 1) {
            nested = encodeURIComponent(nested);
          }

          const once = redacted(`https://shop.test/login?returnUrl=${nested}`);
          expect(once).not.toContain("MARK");
          expect(redacted(once)).toBe(once);
        },
      ),
    );
  });

  it("never keeps the credentials or the e-mail of a return URL encoded up to three times", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 3 }), fc.boolean(), (times, withQuery) => {
        let nested = `https://anna:MARKpass@app.test/u/MARKanna@example.com${withQuery ? "?x=1" : ""}`;
        for (let count = 0; count < times; count += 1) {
          nested = encodeURIComponent(nested);
        }

        const once = redacted(`https://shop.test/login?next=${nested}`);
        expect(once).not.toContain("MARK");
        expect(redacted(once)).toBe(once);
      }),
    );
  });

  it("leaves a clean URL as the URL parser serializes it", () => {
    fc.assert(
      fc.property(fc.webUrl({ withQueryParameters: true }), (url) => {
        fc.pre(
          !/token|code|pass|pwd|secret|key|auth|sess|sid|sig|jwt|otp|credential|ticket|csrf|pin|saml/i.test(
            url,
          ),
        );
        fc.pre(!url.includes("@") && !/\d{13}/.test(url));
        const parsed = new URL(url);
        const kept = HASH_ROUTE.test(parsed.hash) ? parsed.hash : "";
        expect(redacted(url)).toBe(
          `${parsed.protocol}//${parsed.host}${parsed.pathname}${parsed.search}${kept}`,
        );
      }),
    );
  });
});

const HASH_ROUTE = /^#!?\//;
