import { Array, String } from "effect"

const wildcard = "*."

// `*.example.com` allows every subdomain of example.com, not example.com itself.
const matches = (hostname: string) => (pattern: string) => {
  const allowed = String.toLowerCase(pattern)
  if (String.startsWith(wildcard)(allowed)) return String.endsWith(String.slice(1)(allowed))(hostname)
  return hostname === allowed
}

/** Whether `hostname` is one the app is served on: an exact name, or a subdomain of a `*.` pattern. */
export const isAllowedHostname = (hostnames: ReadonlyArray<string>, hostname: string) =>
  Array.some(hostnames, matches(String.toLowerCase(hostname)))
