#!/usr/bin/env bun
// `turnstile-siteverify`: the fake siteverify on TURNSTILE_STUB_PORT, for e2e tests that run a Worker.
import { Config, Effect } from "effect"
import { defaultStubPort } from "./constants.ts"
import { serveSiteverify } from "./stub.ts"

const port = Config.Port("TURNSTILE_STUB_PORT").pipe(Config.withDefault(defaultStubPort))

// The bin is its own entry point.
// oxlint-disable-next-line ts-lint/no-run-promise
Effect.runFork(
  port.pipe(
    Effect.flatMap((listenOn) => Effect.sync(() => serveSiteverify({ port: listenOn }))),
    Effect.tap((server) => Effect.log(`Fake siteverify on ${server.url.href}`)),
  ),
)
