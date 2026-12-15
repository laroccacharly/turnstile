import * as Cloudflare from "@alchemy.run/cloudflare"
import * as Alchemy from "alchemy"
import { Effect } from "effect"
import { encryptedState } from "effect-lib/alchemy"
import { Database } from "./worker/app.ts"
import Worker from "./worker/index.ts"

export default Alchemy.Stack(
  "turnstile-todo",
  { providers: Cloudflare.providers(), state: encryptedState },
  Effect.gen(function* () {
    const database = yield* Database
    const worker = yield* Worker
    return { database: database.databaseName, url: worker.url }
  }),
)
