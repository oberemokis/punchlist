/**
 * Marks the end of an exhaustive `switch` over a union. Reaching it at run time means a value
 * came from outside the type system, which is a programmer error.
 */
export function assertNever(value: never, subject: string): never {
  throw new Error(`Unexpected ${subject}: ${describe(value)}`);
}

// Names the value without its contents: an object may hold a comment or page data, which must
// not end up in an error message or a log.
function describe(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value !== "object" || value === null) return typeof value;
  if ("type" in value && typeof value.type === "string") return value.type;

  return "object";
}
