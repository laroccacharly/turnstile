import { Config, Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "#shared/api"

// The deployed version, which `bun run deploy` waits for.
const version = Config.String("DEPLOY_VERSION").pipe(Effect.orDie)

export const SystemHandlers = HttpApiBuilder.group(Api, "system", (handlers) =>
  handlers.handle("health", () => version.pipe(Effect.map((deployed) => ({ status: "ok", version: deployed })))),
)
