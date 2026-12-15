import { Effect, Option, Redacted } from "effect"
import { type HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http"
import { TurnstileUnavailable, type OutageReason } from "../shared/errors.ts"
import { Answer } from "./answer.ts"
import { transportRetries, verifyTimeout } from "./constants.ts"

/** One token to check. */
export interface Question {
  readonly secret: Redacted.Redacted<string>
  readonly token: string
  readonly remoteIp: Option.Option<string>
  readonly idempotencyKey: string
}

const body = (question: Question) => ({
  secret: Redacted.value(question.secret),
  response: question.token,
  idempotency_key: question.idempotencyKey,
  ...Option.match(question.remoteIp, { onNone: () => ({}), onSome: (remoteip) => ({ remoteip }) }),
})

// Only the message: the error carries the request, whose body holds the secret.
const unavailable = (reason: OutageReason) => (error: { readonly message: string }) =>
  Effect.logError("Turnstile verification unavailable", { reason, message: error.message }).pipe(
    Effect.andThen(Effect.fail(new TurnstileUnavailable({ reason }))),
  )

/** Asks siteverify at `url` about a token, retrying a request lost on its way, within the check's time limit. */
export const askSiteverify = (client: HttpClient.HttpClient, url: string, question: Question) =>
  HttpClientRequest.post(url).pipe(
    HttpClientRequest.bodyJsonUnsafe(body(question)),
    client.execute,
    Effect.flatMap(HttpClientResponse.filterStatusOk),
    Effect.retry({ times: transportRetries }),
    Effect.flatMap(HttpClientResponse.schemaBodyJson(Answer)),
    Effect.timeout(verifyTimeout),
    Effect.catchTags({
      TimeoutError: unavailable("timeout"),
      HttpClientError: unavailable("unreachable"),
      SchemaError: unavailable("malformed-answer"),
    }),
  )
