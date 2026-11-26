import { isBlankText } from "./blank-text.ts";

// Shape checks shared by the guards. Stored data comes back from a structured clone and messages
// from another context, so every value is unknown until one of these proves its type.
export function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function isPositiveInteger(value: unknown): value is number {
  return Number.isSafeInteger(value) && typeof value === "number" && value > 0;
}

export function isNonBlank(value: unknown): value is string {
  return typeof value === "string" && !isBlankText(value);
}

export function isStringArray(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

export function isOneOf<Value extends string>(
  value: unknown,
  allowed: readonly Value[],
): value is Value {
  return typeof value === "string" && allowed.some((entry) => entry === value);
}
