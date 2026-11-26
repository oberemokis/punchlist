// Removes secrets from a page URL before it reaches the prompt, the clipboard or storage (P-RED-2
// in docs/product.md). User name and password go; values of secret parameters become
// `[redacted]`; e-mails, JWTs and card numbers in path segments, parameter names and values
// become their kind in brackets; a fragment is dropped unless it is a hash route, whose path and
// query are redacted the same way. Phone numbers stay: ids in paths look too much like them.
//
// Parameters are found wherever a URL carries them: in the query split at `&` or `;`, in path
// segments with `=` (matrix parameters such as `;jsessionid=`, `/reset/token=abc`), in the
// hash-route query, and inside decoded values that hold another URL, such as `returnUrl` or
// `redirect_uri`, down to a few levels of nesting, including values encoded twice.

import { type MaskKind, maskText } from "./mask-text.ts";
import { isSecretParameter } from "./secret-parameter.ts";

export interface UrlRedactionOptions {
  /** Per-site parameter names to redact on top of the built-in list (P-SET-5). */
  readonly extraParameters?: readonly string[];
  /** Whether e-mails, JWTs and card numbers are masked; a site can turn it off (P-SET-6). */
  readonly maskValues?: boolean;
}

export type UrlRedactionFailure =
  /** The text is not an absolute URL. */
  | "invalid-url"
  /** Only http and https pages are reviewed. */
  | "unsupported-scheme";

export type UrlRedactionResult =
  | { readonly ok: true; readonly url: string }
  | { readonly ok: false; readonly reason: UrlRedactionFailure };

const REDACTED = "[redacted]";
const URL_MASK_KINDS: readonly MaskKind[] = ["jwt", "email", "card"];
const HASH_ROUTE = /^#!?\//u;
// A value nested deeper than this is only masked, not parsed for parameters again.
const MAX_NESTING = 3;
// A value encoded more times than this, beyond its own level, is not decoded further.
const MAX_EXTRA_ENCODINGS = 3;
const NESTED_CREDENTIALS = /^([a-z][\w+.-]*:\/\/)[^/?#@]*@/iu;
const ESCAPE_RUN = /(?:%[\da-f]{2})+/giu;
const ASCII_ESCAPE = /%[0-7][\da-f]/giu;
// An escaped `?`, `=`, `&`, `@`, `:` or `/` left after one decode: a nested URL or query, or the
// credentials and e-mail of one, encoded once more.
const STILL_ENCODED = /%(?:25)*(?:3f|3d|26|40|3a|2f)/iu;
const HEX = 16;

interface Context {
  readonly extraParameters: readonly string[];
  readonly maskValues: boolean;
  readonly depth: number;
  readonly extraEncodings: number;
}

type Decode = (raw: string) => string;

/**
 * Decodes percent escapes and never fails: a run that is not valid UTF-8 keeps its non-ASCII
 * escapes, so one broken byte cannot hide an `@` or a `=` next to it.
 */
function decodePathSegment(raw: string): string {
  return raw.replace(ESCAPE_RUN, (run) => {
    try {
      return decodeURIComponent(run);
    } catch {
      return run.replace(ASCII_ESCAPE, (escape) =>
        String.fromCharCode(Number.parseInt(escape.slice(1), HEX)),
      );
    }
  });
}

function decodeQueryComponent(raw: string): string {
  return decodePathSegment(raw.replaceAll("+", " "));
}

/** Percent-encodes like encodeURIComponent but keeps the brackets of `[email]` readable. */
function encode(text: string): string {
  return encodeURIComponent(text).replaceAll("%5B", "[").replaceAll("%5D", "]");
}

function deeper(context: Context): Context {
  return { ...context, depth: context.depth + 1 };
}

/** A decoded value that may hold another URL or a query, with its parameters redacted. */
function redactNested(text: string, context: Context): string {
  return text
    .replace(NESTED_CREDENTIALS, "$1")
    .split(/([?#])/u)
    .map((part) => (part.includes("=") ? redactQuery(part, decodeQueryComponent, context) : part))
    .join("");
}

/**
 * The redacted form of a decoded value. A value with no `=` but one of those escapes was encoded
 * twice, as a return URL passed through two redirects is; it is decoded once more and
 * encoded back the same number of times. A value with a literal `=` is parsed as it is: its own
 * values are decoded again when they are redacted.
 */
function redactDecoded(decoded: string, context: Context): string {
  if (
    !decoded.includes("=") &&
    context.extraEncodings < MAX_EXTRA_ENCODINGS &&
    STILL_ENCODED.test(decoded)
  ) {
    const again = { ...context, extraEncodings: context.extraEncodings + 1 };
    return maskComponent(decoded, decodePathSegment, again);
  }

  return context.depth < MAX_NESTING ? redactNested(decoded, deeper(context)) : decoded;
}

/** One component, decoded, redacted and masked; the raw text stays when nothing changed. */
function maskComponent(raw: string, decode: Decode, context: Context): string {
  const decoded = decode(raw);
  const nested = redactDecoded(decoded, context);
  const masked = context.maskValues ? maskText(nested, URL_MASK_KINDS) : nested;

  return masked === decoded ? raw : encode(masked);
}

function redactParameter(pair: string, decode: Decode, context: Context): string {
  const equals = pair.indexOf("=");
  if (equals === -1) {
    return maskComponent(pair, decode, context);
  }

  const name = pair.slice(0, equals);
  const value = pair.slice(equals + 1);
  const maskedName = maskComponent(name, decode, context);

  if (value !== "" && isSecretParameter(decode(name), context.extraParameters)) {
    return `${maskedName}=${REDACTED}`;
  }

  return `${maskedName}=${maskComponent(value, decode, context)}`;
}

/** Parameters split at `&` or `;`, the separators kept. */
function redactQuery(query: string, decode: Decode, context: Context): string {
  return query
    .split(/([&;])/u)
    .map((part, index) => (index % 2 === 1 ? part : redactParameter(part, decode, context)))
    .join("");
}

function redactPath(path: string, context: Context): string {
  return path
    .split("/")
    .map((segment) =>
      segment.includes("=")
        ? redactQuery(segment, decodePathSegment, context)
        : maskComponent(segment, decodePathSegment, context),
    )
    .join("/");
}

/** `?a=1` style search or the empty string, redacted. */
function redactSearch(search: string, context: Context): string {
  return search === "" ? "" : `?${redactQuery(search.slice(1), decodeQueryComponent, context)}`;
}

/** A hash route up to a second `#`, which is dropped; any other fragment is dropped whole. */
function redactHash(hash: string, context: Context): string {
  if (!HASH_ROUTE.test(hash)) {
    return "";
  }

  const prefix = hash.startsWith("#!") ? "#!" : "#";
  const rest = hash.slice(prefix.length);
  const second = rest.indexOf("#");
  const route = second === -1 ? rest : rest.slice(0, second);
  const question = route.indexOf("?");
  if (question === -1) {
    return `${prefix}${redactPath(route, context)}`;
  }

  const path = redactPath(route.slice(0, question), context);
  return `${prefix}${path}${redactSearch(route.slice(question), context)}`;
}

/** The URL of a reviewed page without secrets and personal data, or why it cannot be used. */
export function redactUrl(url: string, options: UrlRedactionOptions = {}): UrlRedactionResult {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, reason: "invalid-url" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, reason: "unsupported-scheme" };
  }

  const context: Context = {
    extraParameters: options.extraParameters ?? [],
    maskValues: options.maskValues ?? true,
    depth: 0,
    extraEncodings: 0,
  };
  const path = redactPath(parsed.pathname, context);
  const search = redactSearch(parsed.search, context);
  const hash = redactHash(parsed.hash, context);

  return { ok: true, url: `${parsed.protocol}//${parsed.host}${path}${search}${hash}` };
}
