import { Effect, Option, type Scope, Stream } from "effect"
import type { WidgetOptions } from "./api.ts"
import { TurnstileChallengeFailed, TurnstileLoadFailed, TurnstileRenderFailed } from "./errors.ts"
import { WidgetEvent } from "./events.ts"
import { loadTurnstile } from "./script.ts"
import { renderWidget } from "./render.ts"

// Off the layout: an invisible widget shows nothing, and is gone once it answers.
const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
)

const firstAnswer = (event: WidgetEvent) => !WidgetEvent.$is("Expired")(event)

const toToken = (event: WidgetEvent) =>
  WidgetEvent.$match(event, {
    Solved: ({ token }) => Effect.succeed(token),
    Expired: () => Effect.fail(new TurnstileChallengeFailed()),
    Failed: () => Effect.fail(new TurnstileChallengeFailed()),
  })

/**
 * A token from an invisible widget of `options.sitekey`, rendered for this one call: run it when the user submits,
 * and send the token with the submission.
 */
export const challengeToken = Effect.fn("Turnstile.challengeToken")(function* (
  options: WidgetOptions,
): Effect.fn.Return<string, TurnstileLoadFailed | TurnstileRenderFailed | TurnstileChallengeFailed, Scope.Scope> {
  const api = yield* loadTurnstile
  const element = yield* container
  const answer = yield* renderWidget(api, element, options).pipe(Stream.filter(firstAnswer), Stream.runHead)
  return yield* Option.match(answer, {
    onNone: () => Effect.fail(new TurnstileChallengeFailed()),
    onSome: toToken,
  })
}, Effect.scoped)
