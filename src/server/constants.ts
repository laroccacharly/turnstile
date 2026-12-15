/** How long a whole check may take, its retry included, before Cloudflare counts as unavailable. */
export const verifyTimeout = "10 seconds"

/** Retries of a request that failed on its way: the idempotency key keeps a retried token from counting as spent. */
export const transportRetries = 1

/** The env keys the layer reads, which `turnstile/alchemy` sets. */
export const configKeys = {
  siteKey: "TURNSTILE_SITE_KEY",
  secretKey: "TURNSTILE_SECRET_KEY",
  hostnames: "TURNSTILE_HOSTNAMES",
  siteverifyUrl: "TURNSTILE_SITEVERIFY_URL",
} as const
