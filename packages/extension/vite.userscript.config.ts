import { readFileSync } from "node:fs";

import { defineConfig } from "vite";

import { matchesOf, PLACEHOLDER_MATCH, userscriptHeader } from "./src/userscript/header.ts";

// The userscript build (docs/decisions.md, D18): one readable file for Tampermonkey and its kin.
// PUNCHLIST_MATCH (comma-separated match patterns) lists the pages it runs on; without it the file
// carries a placeholder site and runs nowhere until its user adds sites in the manager.
// PUNCHLIST_UPDATE_URL, if set, is the https address the file is published at, so the manager can
// find newer versions, and PUNCHLIST_VERSION, if set, replaces the version of package.json (the
// release workflow takes it from the tag). Run it with `bun run build:userscript`.
const packageVersion = (
  JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as {
    version: string;
  }
).version;

// A variable that is set but empty is a mistake (an unexpanded tag or list), not "use the default".
function given(name: string): string | undefined {
  const value = process.env[name];
  if (value !== undefined && value.trim() === "") {
    throw new Error(`${name} is set but empty; unset it to use the default.`);
  }
  return value;
}

const version = given("PUNCHLIST_VERSION") ?? packageVersion;
const rawMatches = given("PUNCHLIST_MATCH");
const listed = matchesOf(rawMatches);
if (rawMatches !== undefined && listed.length === 0) {
  throw new Error("PUNCHLIST_MATCH lists no site; unset it to build with the placeholder.");
}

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
          matches: listed.length > 0 ? listed : [PLACEHOLDER_MATCH],
          updateUrl: given("PUNCHLIST_UPDATE_URL"),
        }),
      },
    },
  },
});
