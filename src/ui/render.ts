import { Effect, Queue, Stream } from "effect"
import type { TurnstileApi, WidgetOptions } from "./api.ts"
import { loadTurnstile } from "./script.ts"
import { TurnstileRenderFailed } from "./errors.ts"
import { WidgetEvent } from "./events.ts"

const renderIn = (
  api: TurnstileApi,
  element: HTMLElement,
  options: WidgetOptions,
  send: (event: WidgetEvent) => void,
) =>
  Effect.try({
    try: () =>
      api.render(element, {
        ...options,
        callback: (token) => send(WidgetEvent.Solved({ token })),
        "expired-callback": () => send(WidgetEvent.Expired()),
        "timeout-callback": () => send(WidgetEvent.Expired()),
        "error-callback": () => send(WidgetEvent.Failed({ reason: "challenge" })),
      }),
    catch: (cause) => new TurnstileRenderFailed({ message: String(cause) }),
  })

/** A widget's events, rendered in `element` once and removed when the Stream ends. */
export const renderWidget = (api: TurnstileApi, element: HTMLElement, options: WidgetOptions) =>
  Stream.callback<WidgetEvent, TurnstileRenderFailed>((queue) =>
    Effect.acquireRelease(
      renderIn(api, element, options, (event) => Queue.offerUnsafe(queue, event)),
      (widgetId) => Effect.sync(() => api.remove(widgetId)),
    ),
  )

/** Loads the script, then renders a widget in `element`. Every failure ends the Stream with a `Failed` event. */
export const widgetEvents = (element: HTMLElement, options: WidgetOptions): Stream.Stream<WidgetEvent> =>
  Stream.fromEffect(loadTurnstile).pipe(
    Stream.flatMap((api) => renderWidget(api, element, options)),
    Stream.catchTags({
      TurnstileLoadFailed: () => Stream.succeed(WidgetEvent.Failed({ reason: "load" })),
      TurnstileRenderFailed: () => Stream.succeed(WidgetEvent.Failed({ reason: "render" })),
    }),
  )
