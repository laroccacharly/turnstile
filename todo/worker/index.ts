import * as Cloudflare from "@alchemy.run/cloudflare"
import { Config, Effect, Option } from "effect"
import * as Deploy from "effect-lib/deploy"
import { turnstileEnv } from "turnstile/alchemy"
import { app } from "./app.ts"
import { appName, compatibilityDate, defaultDevPort } from "./constants.ts"
import { domainProps, siteUrl, widget } from "./site.ts"

export default class Worker extends Cloudflare.Worker<Worker>()(
  "Worker",
  Effect.gen(function* () {
    const url = yield* siteUrl
    return {
      name: appName,
      main: import.meta.url,
      compatibility: { date: compatibilityDate },
      assets: { directory: "dist", runWorkerFirst: ["/api/*", "/health"] },
      // Strict, so the e2e tests can rely on the port.
      dev: { port: yield* Config.Port("TODO_DEV_PORT").pipe(Config.withDefault(defaultDevPort)), strictPort: true },
      ...domainProps(url),
      env: {
        // The Worker reads its props again when it runs, so it keeps the URL it was deployed for.
        ...Option.match(url, { onNone: () => ({}), onSome: (site) => ({ TODO_URL: site.origin }) }),
        DEPLOY_VERSION: yield* Deploy.workerVersion(import.meta.dir),
        ...(yield* turnstileEnv(widget)),
      },
    }
  }),
  app,
) {}
