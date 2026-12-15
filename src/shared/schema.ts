import { Schema } from "effect"
import { actionPattern, maxTokenLength } from "./constants.ts"

/**
 * What a widget is rendered for, which Cloudflare reports back with its token. Define it once, in the app's shared
 * constants, and give the same value to the widget and to `verify`: `export const action = Action.make("add_todo")`.
 */
export const Action = Schema.String.check(Schema.isPattern(actionPattern)).pipe(Schema.brand("turnstile/Action"))
export type Action = typeof Action.Type

/** A widget's token, as a request body carries it. */
export const Token = Schema.NonEmptyString.check(Schema.isMaxLength(maxTokenLength))
