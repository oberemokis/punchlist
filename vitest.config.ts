import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/{src,test}/**/*.test.ts"],
    // core describes real DOM elements, so tests run against a DOM implementation by default.
    environment: "happy-dom",
  },
});
