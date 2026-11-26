// Per-site patterns are stored as regular expression sources and compiled with the "u" flag.
export function compileSitePattern(source: string): RegExp | undefined {
  try {
    return new RegExp(source, "u");
  } catch {
    return undefined;
  }
}
