import { Effect, Layer, Redacted } from "effect"
import { HttpClient, HttpClientResponse, type HttpClientRequest } from "effect/http"
import { siteverifyUrl, testKeys } from "../shared/constants.ts"
import { make, Turnstile } from "../server/turnstile.ts"
import { makeFakeSiteverify, Reply, type FakeSiteverify } from "./siteverify.ts"

const bodyText = (request: HttpClientRequest.HttpClientRequest) => {
  if (request.body._tag !== "Uint8Array") return ""
  return new TextDecoder().decode(request.body.body)
}

const respond = (fake: FakeSiteverify, request: HttpClientRequest.HttpClientRequest) =>
  Reply.$match(fake.answer(bodyText(request)), {
    Json: ({ status, body }) =>
      Effect.succeed(HttpClientResponse.fromWeb(request, Response.json(body, { status }))),
    Hang: () => Effect.never,
  })

/** An `HttpClient` that answers every request as `fake` siteverify, in process. Provide it to the verifier only. */
export const siteverifyClient = (fake: FakeSiteverify = makeFakeSiteverify()) =>
  Layer.succeed(
    HttpClient.HttpClient,
    HttpClient.make((request) => respond(fake, request)),
  )

export interface LayerTestOptions {
  /** The hostnames tokens are accepted from: `localhost` unless set. */
  readonly hostnames?: ReadonlyArray<string>
  /** The fake siteverify to answer with, to read its questions; a new one unless set. */
  readonly siteverify?: FakeSiteverify
}

/**
 * The real verifier, asking a fake siteverify in process with Cloudflare's test secret: for a Worker under test, with
 * the fake script in its browser. Every check runs as in production.
 */
export const layerTest = (options: LayerTestOptions = {}) =>
  Layer.effect(
    Turnstile,
    make({
      secret: Redacted.make<string>(testKeys.secretKey.passes),
      hostnames: options.hostnames ?? ["localhost"],
      siteverifyUrl,
    }),
  ).pipe(Layer.provide(siteverifyClient(options.siteverify)))
