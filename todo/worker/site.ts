import { Config, Effect, Option, String } from "effect"
import type { WidgetOptions } from "turnstile/alchemy"
import { appName } from "./constants.ts"

const siteUrlKey = "TODO_URL"

/** Where the app is served, e.g. https://todo.example.com: TODO_URL on deploy, kept in the env. None under `alchemy dev`. */
export const siteUrl = Config.option(Config.URL(siteUrlKey))

// Cloudflare serves workers.dev without a custom domain.
const isCustomDomain = (url: URL) => !String.endsWith(".workers.dev")(url.hostname)

/** The Worker's custom domain, when TODO_URL has one. */
export const domainProps = (url: Option.Option<URL>) =>
  url.pipe(
    Option.filter(isCustomDomain),
    Option.match({ onNone: () => ({}), onSome: ({ hostname }) => ({ domain: hostname }) }),
  )

/** The Turnstile widget for TODO_URL's hostname, which a deploy requires. */
export const widget = Config.URL(siteUrlKey).pipe(
  Effect.map((url): WidgetOptions => ({ name: appName, domains: [url.hostname], mode: "managed" })),
)
