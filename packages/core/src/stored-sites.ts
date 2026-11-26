import { isNonBlank, isRecord, isStringArray } from "./json-shape.ts";
import { failure, type ParseResult, success, within } from "./parse-result.ts";
import { compileSitePattern } from "./site-pattern.ts";
import { invalid, type StoredResult, versioned } from "./stored-result.ts";

export const SITES_VERSION = 1;

// Settings of one origin (P-SET); "always allow" is not stored, the browser's permissions are.
export interface SiteSettings {
  readonly project?: string;
  readonly breadcrumbsSelector?: string;
  readonly stateClassPatterns: readonly string[];
  readonly generatedTokenPatterns: readonly string[];
  readonly wrapperComponents: readonly string[];
  readonly significantParameters: readonly string[];
  readonly redactedParameters: readonly string[];
  readonly maskText: boolean;
}

export interface StoredSites {
  readonly version: typeof SITES_VERSION;
  readonly sites: Readonly<Record<string, SiteSettings>>;
}

export type StoredSitesResult = StoredResult<StoredSites>;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  stateClassPatterns: [],
  generatedTokenPatterns: [],
  wrapperComponents: [],
  significantParameters: [],
  redactedParameters: [],
  maskText: true,
};

const LIST_FIELDS = [
  "wrapperComponents",
  "significantParameters",
  "redactedParameters",
] as const satisfies readonly (keyof SiteSettings)[];

function isOrigin(key: string): boolean {
  try {
    const url = new URL(key);

    return (url.protocol === "http:" || url.protocol === "https:") && url.origin === key;
  } catch {
    return false;
  }
}

function parsePatterns(value: unknown): ParseResult<readonly string[]> {
  if (value === undefined) return success([]);
  if (!isStringArray(value)) return failure("");

  // A blank pattern would match every token, so it is as broken as one that does not compile.
  const broken = value.findIndex(
    (source) => !isNonBlank(source) || compileSitePattern(source) === undefined,
  );

  return broken === -1 ? success([...value]) : failure(`[${broken}]`);
}

function parseNames(value: unknown): ParseResult<readonly string[]> {
  if (value === undefined) return success([]);
  if (!isStringArray(value)) return failure("");

  const blank = value.findIndex((name) => !isNonBlank(name));

  return blank === -1 ? success([...value]) : failure(`[${blank}]`);
}

// Fields added later fall back to their defaults, so an older settings object still parses.
export function parseSiteSettings(value: unknown): ParseResult<SiteSettings> {
  if (!isRecord(value)) {
    return failure("");
  }

  const { project, breadcrumbsSelector, maskText } = value;

  if (project !== undefined && !isNonBlank(project)) return failure("project");
  if (breadcrumbsSelector !== undefined && !isNonBlank(breadcrumbsSelector)) {
    return failure("breadcrumbsSelector");
  }
  if (maskText !== undefined && typeof maskText !== "boolean") return failure("maskText");

  const stateClassPatterns = parsePatterns(value["stateClassPatterns"]);
  if (!stateClassPatterns.ok) return within("stateClassPatterns", stateClassPatterns);

  const generatedTokenPatterns = parsePatterns(value["generatedTokenPatterns"]);
  if (!generatedTokenPatterns.ok) return within("generatedTokenPatterns", generatedTokenPatterns);

  const lists: Partial<Record<(typeof LIST_FIELDS)[number], readonly string[]>> = {};

  for (const field of LIST_FIELDS) {
    const names = parseNames(value[field]);
    if (!names.ok) return within(field, names);
    lists[field] = names.value;
  }

  return success({
    ...(project === undefined ? {} : { project }),
    ...(breadcrumbsSelector === undefined ? {} : { breadcrumbsSelector }),
    stateClassPatterns: stateClassPatterns.value,
    generatedTokenPatterns: generatedTokenPatterns.value,
    wrapperComponents: lists.wrapperComponents ?? [],
    significantParameters: lists.significantParameters ?? [],
    redactedParameters: lists.redactedParameters ?? [],
    maskText: maskText ?? true,
  });
}

// Parses what storage holds under the sites key; a missing value means no settings yet.
export function parseStoredSites(value: unknown): StoredSitesResult {
  if (value === undefined) {
    return { ok: true, value: { version: SITES_VERSION, sites: {} } };
  }

  const checked = versioned(value, SITES_VERSION);
  if (!checked.ok) return checked;

  const { sites } = checked.value;

  if (!isRecord(sites)) return invalid(failure("sites"));

  const entries: [string, SiteSettings][] = [];

  for (const [origin, entry] of Object.entries(sites)) {
    const path = `sites[${JSON.stringify(origin)}]`;
    if (!isOrigin(origin)) return invalid(failure(path));

    const settings = parseSiteSettings(entry);
    if (!settings.ok) return invalid(within(path, settings));

    entries.push([origin, settings.value]);
  }

  return { ok: true, value: { version: SITES_VERSION, sites: Object.fromEntries(entries) } };
}
