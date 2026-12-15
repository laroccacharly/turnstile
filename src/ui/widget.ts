import { Schema } from "effect"
import { Mount } from "effect/ui"
import { Action } from "../shared/schema.ts"
import { widgetEvents } from "./render.ts"

/** The widget's args: its site key, the action it is for, and how it looks. */
export const TurnstileWidgetArgs = Schema.Struct({
  sitekey: Schema.String,
  action: Action,
  theme: Schema.optionalKey(Schema.Literals(["auto", "light", "dark"])),
  size: Schema.optionalKey(Schema.Literals(["normal", "flexible", "compact"])),
  appearance: Schema.optionalKey(Schema.Literals(["always", "execute", "interaction-only"])),
})

/**
 * A Turnstile widget in its element, removed with it. It reports `WidgetEvent`s: map them to the app's messages.
 *
 * ```ts
 * h.div.key(`turnstile-${model.round}`).onMount(
 *   TurnstileWidget({ sitekey, action }).pipe(
 *     Mount.map(WidgetEvent.$match({ Solved: ..., Expired: ..., Failed: ... })),
 *   ),
 * )
 * ```
 *
 * A token is good for one submission: key the element by a round the app bumps after each one, so a new widget
 * takes the spent one's place.
 */
export const TurnstileWidget = Mount.makeStream(
  "TurnstileWidget",
  { args: TurnstileWidgetArgs },
  (element: HTMLElement, options) => widgetEvents(element, options),
)
