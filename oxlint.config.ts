import tsLint, { defineConfig } from "ts-lint/config"

export default defineConfig({
  extends: [tsLint],
  // The Playwright helpers' build, for Node.
  ignorePatterns: ["dist/**"],
  overrides: [
    {
      // effect/ui is experimental as a whole; the widget is built on it on purpose.
      files: ["src/ui/**", "todo/ui/**"],
      rules: { "effecttsgo/experimental-api-usage": "off" },
    },
    {
      // bun:test and Playwright take async test bodies.
      files: ["**/test/**", "**/tests/**", "**/*.test.ts", "**/*.e2e.ts"],
      rules: { "effecttsgo/async-function": "off" },
    },
    {
      // Playwright reads its config in Node, outside Effect.
      files: ["**/playwright.config.ts"],
      rules: {
        "effecttsgo/global-date": "off",
        "effecttsgo/node-builtin-import": "off",
        "ts-lint/no-ternary": "off",
        "effecttsgo/process-env": "off",
      },
    },
  ],
})
