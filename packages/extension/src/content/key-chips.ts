import type { Build } from "./build.ts";

// Keys named in the overlay's own hints. Only these fixed strings become chips, and the text
// around them stays plain text, so the hint reads the same to a screen reader.
const KEYS = /(⌥P|Alt\+P|⌘↵|Ctrl\+↵|Shift|Esc)/u;

// Splits a hint into text and <kbd> chips; the text content of the result equals the hint.
export function keyChipsOf(build: Build, text: string): (string | HTMLElement)[] {
  return text
    .split(KEYS)
    .filter((part) => part !== "")
    .map((part) => (KEYS.test(part) ? build("kbd", { text: part }) : part));
}
