import { existsSync } from "node:fs"
import { defineConfig } from "@playwright/test"

const devPort = 3151
const stubPort = 3155
const baseURL = `http://localhost:${devPort}`

export default defineConfig({
  testDir: "tests",
  testMatch: "*.e2e.ts",
  workers: 1,
  use: {
    baseURL,
    launchOptions: existsSync("/usr/bin/chromium") ? { executablePath: "/usr/bin/chromium" } : {},
  },
  webServer: [
    {
      // turnstile/testing's fake siteverify, so no test reaches Cloudflare.
      command: "bunx turnstile-siteverify",
      env: { TURNSTILE_STUB_PORT: String(stubPort) },
      url: `http://127.0.0.1:${stubPort}/health`,
    },
    {
      // The Worker as deployed, with Cloudflare's test keys and siteverify pointed at the stub.
      command: `bun run build && bunx alchemy dev tests/alchemy.run.ts --no-input --stage e2e-${Date.now()}`,
      env: {
        TODO_DEV_PORT: String(devPort),
        TURNSTILE_SITEVERIFY_URL: `http://127.0.0.1:${stubPort}/turnstile/v0/siteverify`,
      },
      url: `${baseURL}/health`,
      timeout: 60_000,
    },
  ],
})
