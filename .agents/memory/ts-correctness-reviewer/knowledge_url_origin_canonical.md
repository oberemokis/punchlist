# `new URL(key).origin === key` accepts only canonical origins

Source: probe with Bun 1.3.5 (WHATWG URL parser) during the step C core review, 2026-11-26, against `isOrigin` in `packages/core/src/stored-sites.ts`.

Fact: the round-trip check rejects `https://a.b/` (trailing slash), `HTTPS://A.B` (case), `https://a.b:443` (default port) and `https://пример.рф` (Unicode host; the origin is punycode `https://xn--e1afmkfd.xn--p1ai`). It accepts punycode hosts, IPv6 with a port (`http://[::1]:8080`) and a trailing-dot host (`https://a.b.`), which is a distinct origin from `https://a.b`.

Why it matters: stored site settings are keyed by origin, and one non-canonical key makes the whole `StoredSites` value invalid (P-STORE-2: back up, start empty).

How to apply: when reviewing the options page or any writer of site keys, check that the key comes from `new URL(...).origin` (never typed text or a host string), and that lookups use the same canonical form, including the trailing-dot case.
