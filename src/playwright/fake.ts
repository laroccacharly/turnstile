import { Array } from "effect"
import { challengeOrigin } from "../shared/constants.ts"
import { fakeScript, type FakeScriptOptions } from "../testing/script.ts"

/** The part of a Playwright `Route` the fake uses. */
export interface RouteLike {
  readonly fulfill: (options: { readonly contentType: string; readonly body: string }) => Promise<void>
  readonly abort: () => Promise<void>
}

/** The part of a Playwright `Page` the fake uses. */
export interface PageLike {
  readonly route: (url: string, handler: (route: RouteLike) => Promise<void>) => Promise<object | void>
  readonly evaluate: <R>(expression: string) => Promise<R>
}

export interface RouteOptions extends FakeScriptOptions {
  /** How many loads of the script fail before it loads: none unless set. */
  readonly failedLoads?: number
}

/** Serves the fake script in place of Cloudflare's on `page`, so no test reaches Cloudflare. */
export const routeTurnstile = (page: PageLike, options: RouteOptions = {}) => {
  let loads = 0
  return page.route(`${challengeOrigin}/**`, (route) => {
    loads += 1
    if (loads <= (options.failedLoads ?? 0)) return route.abort()
    return route.fulfill({ contentType: "application/javascript", body: fakeScript(options) })
  })
}

/** What a fake widget was rendered with. */
export interface FakeRender {
  readonly id: string
  readonly sitekey: string
  readonly action?: string
  readonly theme?: string
  readonly size?: string
  readonly appearance?: string
}

// Waits for the fake script, which loads after the page.
const whenLoaded = (expression: string) => `(async () => {
  while (window.turnstileFake === undefined) await new Promise((resolve) => setTimeout(resolve, 10));
  return ${expression};
})()`

const call = (page: PageLike, method: string, ...args: ReadonlyArray<string>) =>
  page.evaluate<void>(
    whenLoaded(`window.turnstileFake.${method}(${Array.join(Array.map(args, (arg) => `"${arg}"`), ", ")})`),
  )

/** Drives the fake widgets on `page`; each call acts on the newest live widget, or the next one to render. */
export const fakeWidget = (page: PageLike) => ({
  /** Solves it with a token the fake siteverify passes. */
  solve: () => call(page, "solve"),
  /** Hands out `token`, such as one of `testTokens`. */
  issue: (token: string) => call(page, "issue", token),
  /** Expires its token. */
  expire: () => call(page, "expire"),
  /** Fails its challenge. */
  fail: () => call(page, "fail"),
  /** What every widget so far was rendered with, oldest first. */
  renders: () => page.evaluate<ReadonlyArray<FakeRender>>("window.turnstileFake?.renders ?? []"),
  /** The widgets on the page now. */
  live: () => page.evaluate<ReadonlyArray<string>>("window.turnstileFake?.live() ?? []"),
})
