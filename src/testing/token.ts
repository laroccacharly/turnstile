import { Array, Option, String } from "effect"
import { SecureRandom } from "effect/crypto"
import { fakeTokenPrefix } from "./constants.ts"

/** What a fake token says it was issued for, as a real token tells siteverify. */
export interface Issued {
  readonly hostname: string
  readonly action: string
}

/** A fresh token from the fake widget, as if rendered for `action` on a page of `hostname`. */
export const fakeToken = (issued: Issued) =>
  Array.join([fakeTokenPrefix, issued.action, issued.hostname, SecureRandom.uuidV4Unsafe()], ":")

/** What a fake token was issued for, none for any other token. */
export const readFakeToken = (token: string): Option.Option<Issued> => {
  const [prefix, action, hostname, nonce] = String.split(":")(token)
  if (prefix !== fakeTokenPrefix || hostname === undefined || action === undefined || nonce === undefined) {
    return Option.none()
  }
  return Option.some({ hostname, action })
}
