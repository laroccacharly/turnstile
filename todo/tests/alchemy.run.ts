import * as Cloudflare from "@alchemy.run/cloudflare"
import * as Alchemy from "alchemy"
import * as State from "alchemy/State"
import { Effect } from "effect"
import { Database } from "../worker/app.ts"
import Worker from "../worker/index.ts"

// The app as deployed, on local state, for the e2e tests to run under `alchemy dev`.
export default Alchemy.Stack(
  "turnstile-todo-test",
  { providers: Cloudflare.providers(), state: State.localState() },
  Effect.gen(function* () {
    yield* Database
    return { url: (yield* Worker).url }
  }),
)
