import { Schema } from "effect"

/** Why Cloudflare refused a token: the visitor should take a new challenge. */
export const RejectionReason = Schema.Literals(["malformed", "invalid", "spent", "hostname", "action"])
export type RejectionReason = typeof RejectionReason.Type

/** The token was refused, or was issued for another site or action. Answered with 403. */
export class TurnstileRejected extends Schema.TaggedError<TurnstileRejected, { readonly brand: unique symbol }>()(
  "TurnstileRejected",
  { reason: RejectionReason },
  { httpApiStatus: 403 },
) {}

/** Why the token could not be checked: it says nothing about the visitor. */
export const OutageReason = Schema.Literals(["timeout", "unreachable", "malformed-answer", "internal-error", "secret", "config"])
export type OutageReason = typeof OutageReason.Type

/** Cloudflare could not check the token, or the secret is wrong. Answered with 503. */
export class TurnstileUnavailable extends Schema.TaggedError<TurnstileUnavailable, { readonly brand: unique symbol }>()(
  "TurnstileUnavailable",
  { reason: OutageReason },
  { httpApiStatus: 503 },
) {}
