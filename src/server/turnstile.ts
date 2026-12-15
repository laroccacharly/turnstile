import { Config, Context, Effect, Layer, Option, Redacted, Schema } from "effect"
import { SecureRandom } from "effect/crypto"
import { HttpClient, HttpServerRequest } from "effect/http"
import { siteverifyUrl } from "../shared/constants.ts"
import { TurnstileRejected, TurnstileUnavailable } from "../shared/errors.ts"
import { Token, type Action } from "../shared/schema.ts"
import { judge, type Answer } from "./answer.ts"
import { configKeys } from "./constants.ts"
import { askSiteverify } from "./siteverify.ts"

/** What the verifier needs: the widget's secret, the hostnames the app is served on, and where siteverify is. */
export interface TurnstileOptions {
  readonly secret: Redacted.Redacted<string>
  /** Exact hostnames, or `*.example.com` for every subdomain of example.com. */
  readonly hostnames: ReadonlyArray<string>
  /** Cloudflare's siteverify unless set, e.g. to `turnstile/testing`'s stub. */
  readonly siteverifyUrl: string
}

/** Checks the tokens of a Turnstile widget with Cloudflare. */
export class Turnstile extends Context.Service<
  Turnstile,
  {
    /**
     * Succeeds when Cloudflare issued `token` to a visitor of one of the app's hostnames, for `action`. Fails with
     * `TurnstileRejected` when the visitor should take a new challenge, and with `TurnstileUnavailable` when the token
     * could not be checked. Each token passes once.
     */
    readonly verify: (
      token: string,
      action: Action,
      remoteIp: Option.Option<string>,
    ) => Effect.Effect<void, TurnstileRejected | TurnstileUnavailable>
  }
>()("turnstile/server/turnstile") {}

const details = (answer: Answer) => ({
  errorCodes: answer["error-codes"] ?? [],
  hostname: answer.hostname,
  action: answer.action,
})

// A refusal is the visitor's; an outage is Cloudflare's or the app's, so it is an error.
const logVerdict = (answer: Answer) => (error: TurnstileRejected | TurnstileUnavailable) => {
  if (Schema.is(TurnstileRejected)(error)) {
    return Effect.logWarning("Turnstile rejected the token", { reason: error.reason, ...details(answer) })
  }
  return Effect.logError("Turnstile verification unavailable", { reason: error.reason, ...details(answer) })
}

const isToken = Schema.is(Token)

const verifier = (client: HttpClient.HttpClient, options: TurnstileOptions) =>
  Effect.fn("Turnstile.verify")(function* (
    token: string,
    action: Action,
    remoteIp: Option.Option<string>,
  ): Effect.fn.Return<void, TurnstileRejected | TurnstileUnavailable> {
    if (!isToken(token)) return yield* new TurnstileRejected({ reason: "malformed" })
    const idempotencyKey = yield* Effect.sync(() => SecureRandom.uuidV4Unsafe())
    const answer = yield* askSiteverify(client, options.siteverifyUrl, {
      secret: options.secret,
      token,
      remoteIp,
      idempotencyKey,
    })
    const passed = yield* Effect.fromResult(judge(answer, { hostnames: options.hostnames, action })).pipe(
      Effect.tapError(logVerdict(answer)),
    )
    if (passed.testingKey) {
      yield* Effect.logWarning("Turnstile answered with a test secret: hostname and action were not checked")
    }
  })

/** The verifier for `options`. */
export const make = (options: TurnstileOptions) =>
  HttpClient.HttpClient.pipe(Effect.map((client) => Turnstile.of({ verify: verifier(client, options) })))

/** The options in the env: `TURNSTILE_SECRET_KEY`, `TURNSTILE_HOSTNAMES` (comma separated), `TURNSTILE_SITEVERIFY_URL`. */
export const config = Config.all({
  secret: Config.Redacted(configKeys.secretKey),
  hostnames: Config.Array(Schema.NonEmptyString, configKeys.hostnames),
  siteverifyUrl: Config.String(configKeys.siteverifyUrl).pipe(Config.withDefault(siteverifyUrl)),
})

/** The widget's public site key, `TURNSTILE_SITE_KEY`, for the UI to render the widget with. */
export const siteKey = Config.NonEmptyString(configKeys.siteKey)

// The app is misconfigured, which says nothing about the visitor either.
const configUnavailable = (error: Config.ConfigError) =>
  Effect.logError("Turnstile is not configured", error.message).pipe(
    Effect.andThen(Effect.fail(new TurnstileUnavailable({ reason: "config" }))),
  )

/**
 * The verifier, configured from the env when it verifies, so it can be built where the env has no secret, such as an
 * Alchemy Worker's code evaluated for a deploy. Needs an `HttpClient`, such as `FetchHttpClient.layer`.
 */
export const layer = Layer.effect(
  Turnstile,
  HttpClient.HttpClient.pipe(
    Effect.map((client) =>
      Turnstile.of({
        verify: (token, action, remoteIp) =>
          config.pipe(
            Effect.catch(configUnavailable),
            Effect.flatMap((options) => verifier(client, options)(token, action, remoteIp)),
          ),
      }),
    ),
  ),
)

/** The visitor's IP, which Cloudflare forwards with each request. */
export const remoteIp = (request: HttpServerRequest.HttpServerRequest) =>
  Option.fromNullishOr(request.headers["cf-connecting-ip"])

/**
 * Verifies `token` for `action`, sending the visitor's IP from the current request. In an `HttpApi` handler, yield
 * `Turnstile` when the group is built instead, and call `verify` with `remoteIp(request)`.
 */
export const verifyRequest = Effect.fn("Turnstile.verifyRequest")(function* (
  token: string,
  action: Action,
): Effect.fn.Return<void, TurnstileRejected | TurnstileUnavailable, Turnstile | HttpServerRequest.HttpServerRequest> {
  const request = yield* HttpServerRequest.HttpServerRequest
  const turnstile = yield* Turnstile
  return yield* turnstile.verify(token, action, remoteIp(request))
})
