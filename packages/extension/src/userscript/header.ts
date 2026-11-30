// The metadata block that Tampermonkey (and Violentmonkey, Userscripts) reads from the top of
// the script (docs/decisions.md, D18). It is built from values given at build time: the pages the
// script may run on and where it updates from. Nothing here is guessed, because a header that
// matches every page or points at the wrong address is a permission or a trust decision.

// The site of a build that was given none: a reserved name that never resolves, so the script
// runs nowhere until its user adds sites in the manager (Settings, User matches).
export const PLACEHOLDER_MATCH = "https://punchlist.invalid/*";

export interface UserscriptHeaderSetup {
  readonly version: string;
  readonly matches: readonly string[];
  // Where the built file is published; Tampermonkey checks it for a newer version. Optional.
  readonly updateUrl?: string | undefined;
}

const VERSION_PATTERN = /^\d+(?:\.\d+){0,3}$/u;
const LINE_BREAK = /[\r\n\u2028\u2029]/u;

// Grants the script needs: its own storage across pages, the menu entry, the clipboard.
const GRANTS = [
  "GM_getValue",
  "GM_setValue",
  "GM_addValueChangeListener",
  "GM_removeValueChangeListener",
  "GM_registerMenuCommand",
  "GM_setClipboard",
] as const;

// Splits the comma-separated list of match patterns given at build time. A pattern cannot contain
// a comma.
export function matchesOf(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((match) => match.trim())
    .filter((match) => match !== "");
}

function ensureOneLine(value: string, what: string): string {
  if (value.trim() === "" || LINE_BREAK.test(value)) {
    throw new Error(`The ${what} must be a single non-empty line.`);
  }
  return value;
}

const SCHEMES = new Set(["http", "https", "*"]);
const MATCH_PARTS = /^([^:/]+):\/\/([^/]*)(\/.*)?$/u;

// A pattern must name a site: a scheme of http, https or `*`, and a host that is a fixed name or
// `*.` followed by a name with at least one dot (`*.example.com`, never `*.com` or `*`). The
// build-time list is the whole point of the userscript's reach, so anything broader is refused
// instead of guessed at.
function ensureMatch(raw: string): string {
  ensureOneLine(raw, "match pattern");
  const match = raw.trim();
  const broad = new Error(
    `The match pattern ${match} covers more than a named site; list the sites.`,
  );

  if (match === "*" || match.toLowerCase() === "<all_urls>") throw broad;

  const parts = MATCH_PARTS.exec(match);
  const scheme = parts?.[1];
  const authority = parts?.[2];
  if (scheme === undefined || authority === undefined || !SCHEMES.has(scheme)) throw broad;

  const host = authority.replace(/:(?:\d+|\*)$/u, "");
  const named = host.startsWith("*.") ? host.slice(2) : host;
  if (named === "" || named.includes("*")) throw broad;
  if (host.startsWith("*.") && !named.includes(".")) throw broad;

  return match;
}

function ensureUpdateUrl(url: string): string {
  ensureOneLine(url, "update URL");
  if (new URL(url).protocol !== "https:") {
    throw new Error("The update URL must use https.");
  }
  return url;
}

export function userscriptHeader({ version, matches, updateUrl }: UserscriptHeaderSetup): string {
  if (!VERSION_PATTERN.test(version)) {
    throw new Error(`The version ${version} is not a dotted number.`);
  }
  if (matches.length === 0) {
    throw new Error("Give at least one match pattern; the build supplies a placeholder.");
  }

  const lines = [
    ["name", "Punchlist"],
    ["namespace", "punchlist"],
    ["version", version],
    [
      "description",
      "Pick elements on a live page, comment on them and get one prompt for Claude Code.",
    ],
    ...matches.map((match) => ["match", ensureMatch(match)] as const),
    ["run-at", "document-idle"],
    ["noframes", ""],
    ...GRANTS.map((grant) => ["grant", grant] as const),
    ...(updateUrl === undefined || updateUrl === ""
      ? []
      : [["downloadURL", ensureUpdateUrl(updateUrl)] as const, ["updateURL", updateUrl] as const]),
  ];

  return [
    "// ==UserScript==",
    ...lines.map(([key, value]) => `// @${key.padEnd(12)}${value}`.trimEnd()),
    "// ==/UserScript==",
    "",
  ].join("\n");
}
