// Cloudflare takes a headless browser for a bot, so this stops at what a bot gets: a real widget to solve.

import { expect, test } from "@playwright/test"
import { Array, String } from "effect"
import { challengeOrigin } from "turnstile/playwright"
import { widgetTimeout } from "./constants.ts"

const hasChallengeFrame = (frames: ReadonlyArray<{ url: () => string }>) =>
  Array.some(frames, (frame) => String.startsWith(challengeOrigin)(frame.url()))

test("the page loads Cloudflare's widget, which the CSP allows", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByLabel("New todo")).toBeVisible()
  await expect.poll(() => hasChallengeFrame(page.frames()), { timeout: widgetTimeout }).toBe(true)
  await expect(page.getByText("The verification check could not load.")).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Add" })).toBeDisabled()
})
