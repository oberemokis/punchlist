// Masks personal data in text before it reaches the prompt, the clipboard or storage (P-RED-3 in
// docs/product.md). Each match becomes its kind in brackets, such as `[email]`. No replacement
// matches any pattern again, so masking twice changes nothing.

import { longestCard } from "./card-number.ts";
import { maskSpans } from "./digit-groups.ts";
import { longestPhone } from "./phone-number.ts";

/** What a masked fragment looked like. */
export type MaskKind = "jwt" | "email" | "card" | "phone";

/** Every kind, in the order they are applied: earlier kinds win where matches overlap. */
export const ALL_MASK_KINDS: readonly MaskKind[] = ["jwt", "email", "card", "phone"];

// A JWT starts with the base64url of `{"`. A signed one has three dot-separated parts, an
// encrypted one five, whose second part may be empty.
const JWT_PATTERN = /(?<![A-Za-z0-9])eyJ[\w-]{4,}(?:\.[\w-]*){2}(?:\.[\w-]+){0,2}/gu;
// The domain must not be a retina file name such as `logo@2x.png`.
const EMAIL_PATTERN =
  /(?<![\p{L}\p{N}._%+-])[\p{L}\p{N}._%+-]+@(?!\d+(?:\.\d+)?x\.)[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}/gu;

function maskKind(text: string, kind: MaskKind): string {
  switch (kind) {
    case "jwt":
      return text.replace(JWT_PATTERN, "[jwt]");
    case "email":
      return text.replace(EMAIL_PATTERN, "[email]");
    case "card":
      return maskSpans(text, "[card]", longestCard);
    case "phone":
      return maskSpans(text, "[phone]", longestPhone);
    default:
      return assertNever(kind);
  }
}

function assertNever(value: never): never {
  throw new Error(`Unexpected mask kind: ${String(value)}`);
}

/**
 * Replaces e-mails, JWTs, card numbers and phone numbers in `text`. Passes repeat until nothing
 * changes: a replacement can free a neighbor, as `a@b.co4111111111111111` shows. It ends because
 * every changing pass removes an `@`, digits or a JWT header.
 */
export function maskText(text: string, kinds: readonly MaskKind[] = ALL_MASK_KINDS): string {
  const applied = ALL_MASK_KINDS.filter((kind) => kinds.includes(kind));
  let current = text;

  for (;;) {
    const next = applied.reduce(maskKind, current);
    if (next === current) {
      return next;
    }

    current = next;
  }
}
