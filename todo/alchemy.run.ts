import * as Cloudflare from "@alchemy.run/cloudflare"
import * as Alchemy from "alchemy"
import * as State from "alchemy/State"
import { Effect, Layer } from "effect"
import { encryptedState } from "effect-lib/alchemy"
import { Database } from "./worker/app.ts"
import Worker from "./worker/index.ts"

// `alchemy dev` holds only Cloudflare's test keys, so its state needs no passphrase; a deploy's secrets are encrypted.
// oxlint-disable-next-line ts-lint/no-layer-unwrap -- the phase chooses which state layer to build
const state = Layer.unwrap(
  Effect.gen(function* () {
    if (yield* Alchemy.ALCHEMY_DEV) return State.localState()
    return encryptedState
  }).pipe(Effect.orDie),
)

export default Alchemy.Stack(
  "turnstile-todo",
  { providers: Cloudflare.providers(), state },
  Effect.gen(function* () {
    const database = yield* Database
    const worker = yield* Worker
    return { database: database.databaseName, url: worker.url }
  }),
)
