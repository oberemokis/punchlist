// Classes that describe a state of an element (selected, open, focused) change with interaction,
// so a selector built from them stops matching (P-DATA-4 in docs/product.md).

import { withoutStatefulFlags } from "./without-stateful-flags.ts";

const STATE_WORDS = new Set([
  "active",
  "checked",
  "closed",
  "collapsed",
  "current",
  "disabled",
  "dragging",
  "error",
  "expanded",
  "focus",
  "focused",
  "focus-visible",
  "highlighted",
  "hidden",
  "hover",
  "hovered",
  "invalid",
  "loading",
  "open",
  "opened",
  "pressed",
  "selected",
  "show",
  "valid",
  "visible",
]);

const STATE_PATTERNS: readonly RegExp[] = [
  /^(?:is|has)-/i,
  // BEM modifiers such as button--active and menu--open.
  /--(?:active|checked|closed|collapsed|current|disabled|expanded|focused|hidden|open|opened|selected|visible)$/i,
  // router-link-active, router-link-exact-active and similar.
  /-active$/i,
  // Vue and React transition classes: fade-enter-from, list-leave-active, slide-exit-done.
  /-(?:enter|leave|appear|exit)(?:-(?:from|to|active|done))?$/i,
  // Angular form control states.
  /^ng-(?:untouched|touched|pristine|dirty|valid|invalid|pending|submitted)$/,
];

/** Whether a class describes a state of the element rather than what the element is. */
export function isStateClass(token: string, extraPatterns: readonly RegExp[] = []): boolean {
  if (STATE_WORDS.has(token.toLowerCase())) {
    return true;
  }

  return [...STATE_PATTERNS, ...withoutStatefulFlags(extraPatterns)].some((pattern) =>
    pattern.test(token),
  );
}
