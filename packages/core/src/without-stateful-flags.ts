/**
 * Copies of `patterns` without the g and y flags. Such patterns keep a lastIndex between test()
 * calls and then skip matches; per-site patterns come from user settings and may carry them.
 */
export function withoutStatefulFlags(patterns: readonly RegExp[] | undefined): readonly RegExp[] {
  return (patterns ?? []).map((pattern) =>
    pattern.global || pattern.sticky
      ? new RegExp(pattern.source, pattern.flags.replace(/[gy]/g, ""))
      : pattern,
  );
}
