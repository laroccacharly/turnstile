import { Data } from "effect"

/** What a widget reports: a token, the loss of its token, or a failure. Map it to the app's own messages. */
export type WidgetEvent = Data.TaggedEnum<{
  /** The visitor passed. The token is good for one submission and about five minutes. */
  Solved: { readonly token: string }
  /** The token expired or the challenge timed out: no token until the widget solves again, which it does by itself. */
  Expired: {}
  /** The script did not load, the widget did not render, or the challenge failed. Mount a new widget to retry. */
  Failed: { readonly reason: "load" | "render" | "challenge" }
}>
export const WidgetEvent = Data.taggedEnum<WidgetEvent>()
