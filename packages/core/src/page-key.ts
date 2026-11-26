// The key that groups items by page (P-MARK-4 in docs/product.md): origin, path, the path of a
// hash route, and the query parameters the site marks as significant, sorted so their order in
// the address does not matter. The key is built from the redacted URL, so it never stores a
// secret either.

import { redactUrl, type UrlRedactionOptions, type UrlRedactionResult } from "./redact-url.ts";

export interface PageKeyOptions {
  /** Query parameter names that select different content on the same path (P-SET-5). */
  readonly significantParameters?: readonly string[];
  readonly redaction?: UrlRedactionOptions;
}

export type PageKeyResult =
  | { readonly ok: true; readonly key: string }
  | Extract<UrlRedactionResult, { ok: false }>;

const HASH_ROUTE = /^(#!?)(\/[^?]*)(\?.*)?$/u;
const PERCENT_ESCAPE = /%[\da-f]{2}/giu;

// `caf%c3%a9` and `café` (serialized as `caf%C3%A9`) name the same path.
function withUpperCaseEscapes(path: string): string {
  return path.replace(PERCENT_ESCAPE, (escape) => escape.toUpperCase());
}

function significantPairs(
  queries: readonly string[],
  significant: ReadonlySet<string>,
): [string, string][] {
  return queries
    .flatMap((query) => Array.from(new URLSearchParams(query)))
    .filter(([name]) => significant.has(name))
    .sort(([nameA, valueA], [nameB, valueB]) =>
      nameA === nameB ? compare(valueA, valueB) : compare(nameA, nameB),
    );
}

function compare(left: string, right: string): number {
  if (left === right) {
    return 0;
  }

  return left < right ? -1 : 1;
}

/** The page key of a URL, or why the URL cannot be used. */
export function pageKey(url: string, options: PageKeyOptions = {}): PageKeyResult {
  const redacted = redactUrl(url, options.redaction);
  if (!redacted.ok) {
    return redacted;
  }

  const parsed = new URL(redacted.url);
  const route = HASH_ROUTE.exec(parsed.hash);
  const routePath = route === null ? "" : `${route[1] ?? ""}${route[2] ?? ""}`;
  const pairs = significantPairs(
    [parsed.search, route?.[3] ?? ""],
    new Set(options.significantParameters ?? []),
  );
  const query = pairs.length === 0 ? "" : `?${new URLSearchParams(pairs).toString()}`;

  return {
    ok: true,
    key: `${parsed.origin}${withUpperCaseEscapes(`${parsed.pathname}${routePath}`)}${query}`,
  };
}
