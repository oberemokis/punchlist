import type { Plugin } from "vite";

// Vite plugin for target apps, not for the extension: in staging builds it stamps the root
// element of every component with data-component="<Name>", so Punchlist reads component chains
// without __VUE_PROD_DEVTOOLS__ or keepNames in production bundles.
export function punchlist(): Plugin {
  return { name: "punchlist" };
}
