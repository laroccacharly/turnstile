import { Effect, Option } from "effect"
import { scriptUrl } from "../shared/constants.ts"
import { loadedApi, type TurnstileApi } from "./api.ts"
import { scriptTimeout } from "./constants.ts"
import { TurnstileLoadFailed } from "./errors.ts"

const insertScript = () => {
  const script = document.createElement("script")
  script.src = scriptUrl
  script.async = true
  document.head.append(script)
  return script
}

// The page's script tag, inserted by whichever widget loads first, so every widget shares one script.
const scriptElement = () =>
  Option.fromNullishOr(document.querySelector<HTMLScriptElement>(`script[src="${scriptUrl}"]`)).pipe(
    Option.getOrElse(insertScript),
  )

const awaitScript = Effect.callback<TurnstileApi, TurnstileLoadFailed>((resume) => {
  const script = scriptElement()
  const loaded = () => resume(Effect.fromOption(loadedApi()).pipe(Effect.mapError(() => new TurnstileLoadFailed())))
  const failed = () => resume(Effect.fail(new TurnstileLoadFailed()))
  script.addEventListener("load", loaded)
  script.addEventListener("error", failed)
  return Effect.sync(() => {
    script.removeEventListener("load", loaded)
    script.removeEventListener("error", failed)
  })
})

// A failed load takes its tag with it, so the next widget inserts a new one and tries again.
const forgetScript = Effect.sync(() => document.querySelector(`script[src="${scriptUrl}"]`)?.remove())

/** Turnstile's API, loading its script once per page. A load that fails or times out is forgotten. */
export const loadTurnstile = Effect.sync(loadedApi).pipe(
  Effect.flatMap(
    Option.match({
      onSome: Effect.succeed,
      onNone: () =>
        awaitScript.pipe(
          Effect.timeoutOrElse({ duration: scriptTimeout, orElse: () => Effect.fail(new TurnstileLoadFailed()) }),
          Effect.tapError(() => forgetScript),
        ),
    }),
  ),
)
