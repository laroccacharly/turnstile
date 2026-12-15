/** Where the stub answers, as Cloudflare does. */
export const siteverifyPath = "/turnstile/v0/siteverify"
export const healthPath = "/health"

/** The port `turnstile-siteverify` listens on unless `TURNSTILE_STUB_PORT` says otherwise. */
export const defaultStubPort = 3105

/** How long the stub keeps a `hang` token waiting, past the verifier's time limit. */
export const hangMillis = 15_000

/** The prefix of the tokens the fake script issues. */
export const fakeTokenPrefix = "turnstile-test"

/** Tokens the fake siteverify answers in a set way, whatever issued them. */
export const testTokens = {
  /** Refused as invalid: `invalid-input-response`. */
  invalid: "turnstile-test-invalid",
  /** Refused as already used: `timeout-or-duplicate`. */
  spent: "turnstile-test-spent",
  /** Siteverify answers 503. */
  outage: "turnstile-test-outage",
  /** Siteverify answers `internal-error`. */
  internalError: "turnstile-test-internal-error",
  /** Siteverify never answers in time. */
  hang: "turnstile-test-hang",
} as const
