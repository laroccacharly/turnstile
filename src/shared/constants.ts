/** Where Turnstile's script and its challenge iframe come from. */
export const challengeOrigin = "https://challenges.cloudflare.com"

/** Turnstile's script, rendered explicitly, so the app decides when and where each widget appears. */
export const scriptUrl = `${challengeOrigin}/turnstile/v0/api.js?render=explicit`

/** Cloudflare's endpoint that checks a token. */
export const siteverifyUrl = `${challengeOrigin}/turnstile/v0/siteverify`

/** The sources a Content-Security-Policy must allow for the widget to load. */
export const contentSecurityPolicy = {
  "script-src": [challengeOrigin],
  "frame-src": [challengeOrigin],
} as const

// Cloudflare's limits: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
export const maxTokenLength = 2048
export const actionPattern = /^[\w-]{1,32}$/

/**
 * Cloudflare's test keys, which work on any hostname and never reach a real challenge. A test secret's answer says it
 * came from a testing key, and carries neither the page's hostname nor the widget's action.
 */
export const testKeys = {
  siteKey: {
    passes: "1x00000000000000000000AA",
    fails: "2x00000000000000000000AB",
    passesInvisible: "1x00000000000000000000BB",
    failsInvisible: "2x00000000000000000000BB",
    interactive: "3x00000000000000000000FF",
  },
  secretKey: {
    passes: "1x0000000000000000000000000000000AA",
    fails: "2x0000000000000000000000000000000AA",
    spent: "3x0000000000000000000000000000000AA",
  },
  /** The token a test site key's widget hands out. */
  dummyToken: "XXXX.DUMMY.TOKEN.XXXX",
} as const
