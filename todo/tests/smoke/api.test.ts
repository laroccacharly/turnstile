// Checks the deployed Worker through its typed API, with real Turnstile. No test adds a todo: that takes a solved
// check. Cloudflare's DNS finds the Worker, so a smoke run right after a deploy is not stopped by a stale resolver.

import { describe, expect, test } from "bun:test"
import { Effect, Record } from "effect"
import * as CloudflareDns from "effect-lib/cloudflare-dns"
import { HttpApiClient } from "effect/http-api"
import { testKeys } from "turnstile/testing"
import { Api } from "#shared/api"
import { smokeTitle } from "./constants.ts"
import { SmokeSettings } from "./settings.ts"

type TodoApi = HttpApiClient.ForApi<typeof Api>

const deployedApi = Effect.gen(function* () {
  const { url } = yield* SmokeSettings
  return yield* HttpApiClient.make(Api, { baseUrl: url })
})


const run = <A, E>(use: (api: TodoApi) => Effect.Effect<A, E>) =>
  deployedApi.pipe(Effect.flatMap(use), Effect.provide([SmokeSettings.layer, CloudflareDns.layer()]), Effect.runPromise)

const testSiteKeys: ReadonlyArray<string> = Record.values(testKeys.siteKey)

describe("the deployed Worker", () => {
  test("is healthy", async () => {
    expect(await run((api) => api.system.health())).toMatchObject({ status: "ok" })
  })

  test("gives the UI a real site key, not a test one", async () => {
    const { siteKey } = await run((api) => api.todos.settings())
    expect(testSiteKeys).not.toContain(siteKey)
  })

  test("lists the todos from its database", async () => {
    expect(await run((api) => api.todos.list())).toEqual(expect.any(Array))
  })

  // Only a real secret refuses both: a test secret passes the dummy token.
  test.each(["made-up-token", testKeys.dummyToken])("refuses a token no widget issued: %s", async (token) => {
    const refusal = await run((api) => api.todos.create({ payload: { title: smokeTitle, token } }).pipe(Effect.flip))
    expect(refusal).toMatchObject({ _tag: "TurnstileRejected", reason: "invalid" })
  })
})
