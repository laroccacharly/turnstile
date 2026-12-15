import * as Cloudflare from "@alchemy.run/cloudflare"
import { ALCHEMY_DEV, ALCHEMY_PHASE } from "alchemy/Phase"
import type { Input } from "alchemy/Input"
import { Array, Config, Effect, Option, Redacted } from "effect"
import { configKeys } from "../server/constants.ts"
import { testKeys } from "../shared/constants.ts"
import { devHostname, widgetId } from "./constants.ts"

/** The widget an app deploys. */
export interface WidgetOptions {
  /** The widget's name in Cloudflare's dashboard, also how `alchemy deploy --adopt` finds it. */
  readonly name: string
  /** The hostnames the widget runs on; Cloudflare covers their subdomains. */
  readonly domains: ReadonlyArray<string>
  /** `managed` unless set. */
  readonly mode?: Cloudflare.Turnstile.WidgetMode
  /** The hostnames the Worker accepts tokens from, `domains` unless set: exact, or `*.example.com`. */
  readonly hostnames?: ReadonlyArray<string>
}

/** Turnstile's keys and hostnames in the Worker's env, where `turnstile/server`'s layer reads them. */
export interface TurnstileEnv {
  readonly TURNSTILE_SITE_KEY: Input<string>
  readonly TURNSTILE_SECRET_KEY: Input<Redacted.Redacted<string>>
  readonly TURNSTILE_HOSTNAMES: string
  readonly TURNSTILE_SITEVERIFY_URL?: string
}

const siteverifyUrlEnv = Config.String(configKeys.siteverifyUrl).pipe(
  Config.option,
  Effect.map(Option.match({ onNone: () => ({}), onSome: (TURNSTILE_SITEVERIFY_URL) => ({ TURNSTILE_SITEVERIFY_URL }) })),
)

// The Worker evaluates its props again when it runs, where the keys are already in its env.
const runtimeEnv = Effect.gen(function* () {
  return {
    TURNSTILE_SITE_KEY: yield* Config.NonEmptyString(configKeys.siteKey),
    TURNSTILE_SECRET_KEY: yield* Config.Redacted(configKeys.secretKey),
    TURNSTILE_HOSTNAMES: yield* Config.String(configKeys.hostnames),
    ...(yield* siteverifyUrlEnv),
  }
})

// Cloudflare's always-passing test keys, so no widget is made for a local run. The siteverify URL may point to
// `turnstile/testing`'s stub.
const devEnv = siteverifyUrlEnv.pipe(
  Effect.map((siteverifyUrl) => ({
    TURNSTILE_SITE_KEY: testKeys.siteKey.passes,
    TURNSTILE_SECRET_KEY: Redacted.make<string>(testKeys.secretKey.passes),
    TURNSTILE_HOSTNAMES: devHostname,
    ...siteverifyUrl,
  })),
)

const deployedEnv = (options: WidgetOptions) =>
  Cloudflare.Turnstile.Widget(widgetId, {
    name: options.name,
    domains: [...options.domains],
    mode: options.mode ?? "managed",
  }).pipe(
    Effect.map((widget) => ({
      TURNSTILE_SITE_KEY: widget.sitekey,
      TURNSTILE_SECRET_KEY: widget.secret,
      TURNSTILE_HOSTNAMES: Array.join(options.hostnames ?? options.domains, ","),
    })),
  )

const optionsOf = <E, R>(widget: WidgetOptions | Effect.Effect<WidgetOptions, E, R>) => {
  if (Effect.isEffect(widget)) return widget
  return Effect.succeed(widget)
}

/**
 * Turnstile's env for a Worker's props: Cloudflare's test keys under `alchemy dev`, an Alchemy-managed widget on
 * deploy, and the keys already in the env when the Worker runs. `widget` is only evaluated on deploy, so it may read
 * settings that only a deploy has, such as the app's URL.
 *
 * ```ts
 * env: { ...(yield* turnstileEnv({ name: "todo", domains: ["todo.example.com"] })) }
 * ```
 */
export const turnstileEnv = Effect.fn("turnstileEnv")(function* <E = never, R = never>(
  widget: WidgetOptions | Effect.Effect<WidgetOptions, E, R>,
): Effect.fn.Return<TurnstileEnv, Config.ConfigError | E, R | Cloudflare.Providers> {
  if ((yield* ALCHEMY_PHASE) === "runtime") return yield* runtimeEnv
  if (yield* ALCHEMY_DEV) return yield* devEnv
  const options = yield* optionsOf(widget)
  return yield* deployedEnv(options)
})
