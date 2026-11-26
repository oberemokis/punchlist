// Result of a hand-written guard over untrusted data: stored values and cross-context messages.
// The path names the first field that failed, for one log line; it never carries the value.
export type ParseResult<Value> = ParseSuccess<Value> | ParseFailure;

export interface ParseSuccess<Value> {
  readonly ok: true;
  readonly value: Value;
}

export interface ParseFailure {
  readonly ok: false;
  readonly path: string;
}

export function success<Value>(value: Value): ParseSuccess<Value> {
  return { ok: true, value };
}

export function failure(path: string): ParseFailure {
  return { ok: false, path };
}

// Prefixes the path of a nested failure with the field or index that holds it.
export function within(prefix: string, result: ParseFailure): ParseFailure {
  if (result.path === "") {
    return failure(prefix);
  }

  const separator = result.path.startsWith("[") ? "" : ".";

  return failure(`${prefix}${separator}${result.path}`);
}
