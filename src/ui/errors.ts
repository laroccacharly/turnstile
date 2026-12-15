import { Schema } from "effect"

/** Turnstile's script did not load: blocked, offline, or too slow. */
export class TurnstileLoadFailed extends Schema.TaggedError<TurnstileLoadFailed, { readonly brand: unique symbol }>()("TurnstileLoadFailed", {}) {}

/** Turnstile refused to render the widget, e.g. for an unknown site key. */
export class TurnstileRenderFailed extends Schema.TaggedError<TurnstileRenderFailed, { readonly brand: unique symbol }>()("TurnstileRenderFailed", {
  message: Schema.String,
}) {}

/** The challenge ended in an error, or without a token. */
export class TurnstileChallengeFailed extends Schema.TaggedError<TurnstileChallengeFailed, { readonly brand: unique symbol }>()(
  "TurnstileChallengeFailed",
  {},
) {}
