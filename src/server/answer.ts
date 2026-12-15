import { Array, Option, Result, Schema } from "effect"
import { TurnstileRejected, TurnstileUnavailable } from "../shared/errors.ts"
import type { Action } from "../shared/schema.ts"
import { isAllowedHostname } from "./hostnames.ts"

/** Siteverify's answer, as far as the check needs it. */
export const Answer = Schema.Struct({
  success: Schema.Boolean,
  "error-codes": Schema.String.pipe(Schema.Array, Schema.optionalKey),
  hostname: Schema.optionalKey(Schema.String),
  action: Schema.optionalKey(Schema.String),
  metadata: Schema.optionalKey(Schema.Struct({ result_with_testing_key: Schema.optionalKey(Schema.Boolean) })),
})
export type Answer = typeof Answer.Type

/** What a token must have been issued for. */
export interface Expected {
  readonly hostnames: ReadonlyArray<string>
  readonly action: Action
}

/** A passed check, and whether a test secret answered it, so neither hostname nor action could be checked. */
export interface Passed {
  readonly testingKey: boolean
}

// Codes that blame the server, not the visitor: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
const secretErrors = ["missing-input-secret", "invalid-input-secret"]

const outage = (codes: ReadonlyArray<string>): Option.Option<TurnstileUnavailable> => {
  if (codes.includes("internal-error")) return Option.some(new TurnstileUnavailable({ reason: "internal-error" }))
  if (Array.some(codes, (code) => secretErrors.includes(code))) return Option.some(new TurnstileUnavailable({ reason: "secret" }))
  return Option.none()
}

const refusal = (codes: ReadonlyArray<string>) => {
  if (codes.includes("timeout-or-duplicate")) return new TurnstileRejected({ reason: "spent" })
  return new TurnstileRejected({ reason: "invalid" })
}

// Cloudflare's test secrets answer with a placeholder hostname and no action: a real secret never gets this answer.
const isTestingKey = (answer: Answer) => answer.metadata?.result_with_testing_key === true

const issuedFor = (answer: Answer, expected: Expected): Result.Result<Passed, TurnstileRejected> => {
  if (!isAllowedHostname(expected.hostnames, answer.hostname ?? "")) {
    return Result.fail(new TurnstileRejected({ reason: "hostname" }))
  }
  if (answer.action !== expected.action) return Result.fail(new TurnstileRejected({ reason: "action" }))
  return Result.succeed({ testingKey: false })
}

/** Decides what siteverify's answer means: an outage, a refused token, a token for another site or action, or a pass. */
export const judge = (
  answer: Answer,
  expected: Expected,
): Result.Result<Passed, TurnstileRejected | TurnstileUnavailable> => {
  const codes = answer["error-codes"] ?? []
  const unavailable = outage(codes)
  if (Option.isSome(unavailable)) return Result.fail(unavailable.value)
  if (!answer.success) return Result.fail(refusal(codes))
  if (isTestingKey(answer)) return Result.succeed({ testingKey: true })
  return issuedFor(answer, expected)
}
