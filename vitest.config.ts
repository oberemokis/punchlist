import { mkdirSync } from "node:fs";
import { join } from "node:path";

import { playwright } from "@vitest/browser-playwright";
import { configDefaults, defineConfig } from "vitest/config";

// Tests that only real engines can answer, such as escaped selectors happy-dom cannot parse.
const BROWSER_ONLY = "packages/*/{src,test}/**/*.browser.test.ts";

// macOS 27 protects ~/Library/Application Support/Firefox, so Firefox started from a
// terminal cannot find its profile folder and exits (Mozilla bug 2069536,
// microsoft/playwright#42768). Pointing its app data at a project cache avoids the folder.
const FIREFOX_APP_DATA = join(import.meta.dirname, "node_modules", ".cache", "firefox-app-data");

function firefoxEnvironment(): Record<string, string> {
  if (process.platform !== "darwin") {
    return {};
  }

  const appData = join(FIREFOX_APP_DATA, "roaming");
  const localAppData = join(FIREFOX_APP_DATA, "local");

  mkdirSync(appData, { recursive: true });
  mkdirSync(localAppData, { recursive: true });

  return { MOZ_APP_DATA: appData, MOZ_LOCAL_APP_DATA: localAppData };
}

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "happy-dom",
          include: ["packages/*/{src,test}/**/*.test.ts"],
          exclude: [...configDefaults.exclude, BROWSER_ONLY],
          // core describes real DOM elements, so tests run against a DOM implementation.
          environment: "happy-dom",
        },
      },
      {
        // Layer 3 of D17: the same DOM code in the engines of Chrome, Firefox and Safari.
        test: {
          name: "browser",
          // Everything happy-dom leaves out runs here, so no browser-only file is skipped.
          include: ["packages/core/test/**/*.test.ts", BROWSER_ONLY],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [
              { browser: "chromium" },
              {
                browser: "firefox",
                provider: playwright({
                  launchOptions: { env: { ...process.env, ...firefoxEnvironment() } },
                }),
              },
              { browser: "webkit" },
            ],
          },
        },
      },
    ],
  },
});
