// The fingerprint that tells whether a stored selector still finds the same element after a
// reload (P-MARK-2 in docs/product.md): its tag, its text and its component chain. Each part is
// the cleaned value the prompt shows, so a fingerprint holds no more page data than the item.

export interface FingerprintParts {
  readonly tag: string;
  readonly text: string;
  readonly components: readonly string[];
}

/** A string equal for two elements exactly when their tag, text and chain are equal. */
export function fingerprintOf(parts: FingerprintParts): string {
  // JSON keeps the parts apart, so no text can imitate a different split into parts.
  return JSON.stringify([parts.tag.toLowerCase(), parts.text, parts.components]);
}
