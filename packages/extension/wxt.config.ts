import { defineConfig } from "wxt";

// One Manifest V3 build per browser: Chromium (Chrome, Edge, Arc), Firefox and Safari; see
// docs/decisions.md (D12). WXT defaults Firefox and Safari to Manifest V2, so the version is set
// explicitly. Permissions stay minimal: page access comes from activeTab on the user's gesture,
// never from broad host permissions. Every UI is plain DOM with no framework (D15).
export default defineConfig({
  srcDir: "src",
  manifestVersion: 3,
  // Extension pages load their own chunks; Vite's modulepreload polyfill would only add a fetch.
  vite: () => ({ build: { modulePreload: { polyfill: false } } }),
  manifest: ({ browser }) => ({
    name: "Punchlist",
    description:
      "Pick elements on a live page, comment on them and get one prompt for Claude Code.",
    permissions: ["storage", "activeTab", "scripting"],
    action: {},
    ...(browser === "firefox" && {
      browser_specific_settings: {
        gecko: {
          id: "@punchlist",
          strict_min_version: "140.0",
          // Punchlist sends nothing anywhere: no backend, no network requests.
          data_collection_permissions: { required: ["none"] },
        },
      },
    }),
  }),
});
