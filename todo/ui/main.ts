import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { BrowserHost } from "effect/ui/html"
import { TodoApp } from "./app.ts"

const app = BrowserHost.mount(TodoApp, {}, document.querySelector("#app")!).pipe(
  Layer.provide(FetchHttpClient.layer),
  Layer.launch,
)

// The page's one entry point.
// oxlint-disable-next-line ts-lint/no-run-promise
Effect.runFork(app)
