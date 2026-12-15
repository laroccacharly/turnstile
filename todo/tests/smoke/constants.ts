/** How long the widget may take to load Cloudflare's challenge frame. */
export const widgetTimeout = 15_000

/** How long a person has to solve the check and add a todo in the headful run. */
export const manualTimeout = 300_000

/** The title of a smoke test's todo, which Cloudflare refuses before it is added. */
export const smokeTitle = "Smoke test"

/** The Playwright projects: headless, or in a window for a person. */
export const projects = ["widget", "manual"] as const

/** Where `run.ts` hands Playwright what it found, since Playwright runs in Node, which can't load effect-lib. */
export const playwrightEnv = {
  url: "SMOKE_URL",
  hostRules: "SMOKE_HOST_RULES",
} as const

export const playwrightConfig = "tests/smoke/playwright.config.ts"
