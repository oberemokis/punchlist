// The component chain of a picked element as the prompt shows it (P-DATA-3 in
// docs/product.md): names from the page down to the element, without framework wrappers,
// providers, minified names and repeats. The MAIN-world reader collects the raw names; this
// module only cleans them.

/** Framework components that wrap others and never name a part of the app. */
const WRAPPER_COMPONENTS = new Set([
  "Anonymous",
  "AsyncComponentWrapper",
  "BaseTransition",
  "Fragment",
  "KeepAlive",
  "Profiler",
  "RouterView",
  "StrictMode",
  "Suspense",
  "Teleport",
  "Transition",
  "TransitionGroup",
]);

// React and its helpers name a wrapped component `ForwardRef(Inner)`, `Memo(Inner)` and so on.
const WRAPPED_NAME = /^[\w$]+\((.*)\)$/u;
// Letters, digits, `_`, `$`, `-` (Vue file names) and `.` (compound components such as `Tabs.List`).
const COMPONENT_NAME = /^[\p{L}_$][\p{L}\p{N}_$.-]*$/u;
// A bundler without keepNames shortens names to one or two characters, such as `e` or `Xt`.
const MINIFIED_MAX_LENGTH = 2;
const PROVIDER_SUFFIX = /(?:Provider|Consumer|Context)$/u;

// Wrappers also wrap host elements, as in `Styled(div)`; a lower-case word inside a wrapper is
// a tag name, not a component.
const HOST_ELEMENT = /^[a-z][a-z\d]*$/u;

function unwrap(name: string): string {
  let current = name.trim();
  let match = WRAPPED_NAME.exec(current);
  let wrapped = false;

  while (match !== null) {
    current = (match[1] ?? "").trim();
    wrapped = true;
    match = WRAPPED_NAME.exec(current);
  }

  return wrapped && HOST_ELEMENT.test(current) ? "" : current;
}

function isMeaningful(name: string, extraWrappers: ReadonlySet<string>): boolean {
  return (
    COMPONENT_NAME.test(name) &&
    name.length > MINIFIED_MAX_LENGTH &&
    !WRAPPER_COMPONENTS.has(name) &&
    !PROVIDER_SUFFIX.test(name) &&
    !extraWrappers.has(name)
  );
}

/**
 * The chain without wrappers, root first. `extraWrappers` is the per-site list of names to
 * drop (P-SET-4); a name matches it exactly.
 */
export function cleanComponentChain(
  names: readonly string[],
  extraWrappers: readonly string[] = [],
): string[] {
  const dropped = new Set(extraWrappers);
  const chain: string[] = [];

  for (const name of names.map(unwrap)) {
    if (isMeaningful(name, dropped) && chain.at(-1) !== name) {
      chain.push(name);
    }
  }

  return chain;
}
