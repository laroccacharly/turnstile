import * as Cloudflare from "@alchemy.run/cloudflare"
import * as SQL from "@alchemy.run/cloudflare/D1/SQL"
import * as Http from "alchemy/Http"
import { Effect, Layer } from "effect"
import { FetchHttpClient, HttpRouter } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import * as Turnstile from "turnstile/server"
import { Api } from "#shared/api"
import { appName } from "./constants.ts"
import { SystemHandlers } from "./system.ts"
import { TodosHandlers } from "./todos.ts"

export const Database = Cloudflare.D1.Database("Database", {
  name: `${appName}-db`,
  migrations: "migrations",
})

// Turnstile reads its keys from the env when it verifies, so it is built here, where a deploy evaluates this code
// without them.
const turnstile = Turnstile.layer.pipe(Layer.provide(FetchHttpClient.layer))

/** The Worker's code: the API, over D1, with Turnstile in front of adding a todo. */
export const app = Effect.gen(function* () {
  const binding = yield* Database
  const database = yield* Cloudflare.D1.QueryDatabase(binding)
  const api = HttpApiBuilder.layer(Api).pipe(
    Layer.provide([TodosHandlers, SystemHandlers]),
    Layer.provide([SQL.D1Layer(database), turnstile, Http.Platform]),
  )
  return { fetch: yield* HttpRouter.toHttpEffect(api) }
  // The Worker's entry point, where Alchemy's binding layer is provided.
  // oxlint-disable-next-line effecttsgo/strict-effect-provide
}).pipe(Effect.provide(Cloudflare.D1.QueryDatabaseBinding))
