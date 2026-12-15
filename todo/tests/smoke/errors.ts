import { Schema } from "effect"

/** Playwright's run failed, or could not start. */
export class PlaywrightFailed extends Schema.TaggedError<PlaywrightFailed, { readonly brand: unique symbol }>()("PlaywrightFailed", {
  message: Schema.String,
}) {}

export const missingPlaywrightEnv = "Run the browser smoke tests with `bun run smoke` or `bun run smoke:manual`"
