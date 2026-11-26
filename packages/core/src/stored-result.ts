import { isRecord } from "./json-shape.ts";
import { failure, type ParseFailure, type ParseSuccess, success } from "./parse-result.ts";

// A stored value that does not parse: the caller starts empty and backs up the raw value (P-STORE-2).
export interface StoredInvalid extends ParseFailure {
  readonly reason: "invalid";
}

// A later Punchlist wrote the value: keep it aside, never overwrite it with an older schema.
export interface StoredNewer {
  readonly ok: false;
  readonly reason: "newer";
  readonly version: number;
}

export type StoredResult<Value> = ParseSuccess<Value> | StoredInvalid | StoredNewer;

export function invalid(failed: ParseFailure): StoredInvalid {
  return { ...failed, reason: "invalid" };
}

// Checks the envelope every stored value shares: an object with a version this code can read.
// Migrations from older versions hook in here when a version 2 appears.
export function versioned(
  value: unknown,
  current: number,
): StoredResult<Readonly<Record<string, unknown>>> {
  if (!isRecord(value)) {
    return invalid(failure(""));
  }

  const { version } = value;

  if (typeof version === "number" && Number.isSafeInteger(version) && version > current) {
    return { ok: false, reason: "newer", version };
  }

  if (version !== current) {
    return invalid(failure("version"));
  }

  return success(value);
}
