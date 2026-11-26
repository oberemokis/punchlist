import { type Box, parseBox, type Viewport } from "./box.ts";
import { isFiniteNumber, isNonBlank, isRecord, isStringArray } from "./json-shape.ts";
import { failure, type ParseResult, success, within } from "./parse-result.ts";

// What Punchlist keeps about one picked element (P-DATA). Every text in it is already redacted.
export interface ElementRecord {
  readonly url: string;
  readonly pageTitle: string;
  readonly breadcrumbs: readonly string[];
  readonly tag: string;
  readonly text: string;
  readonly components: readonly string[];
  readonly selector: string;
  readonly testId?: string;
  readonly rect: Box;
  readonly viewport: Viewport;
  readonly fingerprint: string;
  readonly screenshotId?: string;
}

function parseViewport(value: unknown): ParseResult<Viewport> {
  if (!isRecord(value)) {
    return failure("");
  }

  const { width, height } = value;

  if (!isFiniteNumber(width) || width < 0) return failure("width");
  if (!isFiniteNumber(height) || height < 0) return failure("height");

  return success({ width, height });
}

function isOptionalToken(value: unknown): value is string | undefined {
  return value === undefined || isNonBlank(value);
}

// Builds a fresh record from the checked fields, so unknown keys never reach storage.
export function parseElementRecord(value: unknown): ParseResult<ElementRecord> {
  if (!isRecord(value)) {
    return failure("");
  }

  const { url, pageTitle, breadcrumbs, tag, text, components, selector, testId } = value;
  const { fingerprint, screenshotId } = value;

  if (!isNonBlank(url)) return failure("url");
  if (typeof pageTitle !== "string") return failure("pageTitle");
  if (!isStringArray(breadcrumbs)) return failure("breadcrumbs");
  if (!isNonBlank(tag)) return failure("tag");
  if (typeof text !== "string") return failure("text");
  if (!isStringArray(components)) return failure("components");
  if (!isNonBlank(selector)) return failure("selector");
  if (!isOptionalToken(testId)) return failure("testId");
  if (typeof fingerprint !== "string") return failure("fingerprint");
  if (!isOptionalToken(screenshotId)) return failure("screenshotId");

  const rect = parseBox(value["rect"]);
  if (!rect.ok) return within("rect", rect);

  const viewport = parseViewport(value["viewport"]);
  if (!viewport.ok) return within("viewport", viewport);

  return success({
    url,
    pageTitle,
    breadcrumbs: [...breadcrumbs],
    tag,
    text,
    components: [...components],
    selector,
    ...(testId === undefined ? {} : { testId }),
    rect: rect.value,
    viewport: viewport.value,
    fingerprint,
    ...(screenshotId === undefined ? {} : { screenshotId }),
  });
}
