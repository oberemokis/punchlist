import { readFileSync } from "node:fs";

import { defineConfig } from "vite";

import { matchesOf, userscriptHeader } from "./src/userscript/header.ts";

// The userscript build (docs/decisions.md, D18): one readable file for Tampermonkey and its kin.
// The pages it runs on come from PUNCHLIST_MATCH (comma-separated match patterns, required), and
// PUNCHLIST_UPDATE_URL, if set, is the https address the file is published at, so the manager
// can find newer versions. Run it with `bun run build:userscript`.
const { version } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
) as { version: string };

export default defineConfig({
  build: {
    outDir: ".output/userscript",
    emptyOutDir: true,
    // The file is read by the people who install it; minified code would hide what it does.
    minify: false,
    target: "es2022",
    modulePreload: { polyfill: false },
    lib: {
      entry: "src/userscript/main.ts",
      formats: ["iife"],
      name: "Punchlist",
      fileName: () => "punchlist.user.js",
    },
    rollupOptions: {
      output: {
        banner: userscriptHeader({
          version,
          matches: matchesOf(process.env["PUNCHLIST_MATCH"]),
          updateUrl: process.env["PUNCHLIST_UPDATE_URL"],
        }),
      },
    },
  },
});
