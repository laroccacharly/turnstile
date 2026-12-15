import { describe, expect, test } from "bun:test"
import { ConfigProvider, Effect, Exit, Fiber, Layer, Option, Redacted, String } from "effect"
import { HttpServerRequest } from "effect/http"
import { TestClock } from "effect/testing"
import * as Server from "turnstile/server"
import { Action, TurnstileRejected, TurnstileUnavailable } from "turnstile/shared"
import { fakeToken, layerTest, makeFakeSiteverify, siteverifyClient, testKeys, testTokens } from "turnstile/testing"

const action = Action.make("add_todo")
const localToken = () => fakeToken({ hostname: "localhost", action })

const verifyWith = (siteverify: ReturnType<typeof makeFakeSiteverify>, hostnames = ["localhost"]) =>
  (token: string, expected = action) =>
    Server.Turnstile.use((turnstile) => turnstile.verify(token, expected, Option.none())).pipe(
      Effect.provide(layerTest({ siteverify, hostnames })),
      Effect.runPromiseExit,
    )

const failure = <A, E>(exit: Exit.Exit<A, E>) => Exit.findErrorOption(exit).pipe(Option.getOrUndefined)

describe("verify", () => {
  test("passes a token issued for the action on an allowed hostname, once", async () => {
    const siteverify = makeFakeSiteverify()
    const verify = verifyWith(siteverify)
    const token = localToken()
    expect(Exit.isSuccess(await verify(token))).toBe(true)
    expect(failure(await verify(token))).toEqual(new TurnstileRejected({ reason: "spent" }))
  })

  test("rejects a token issued for another action or hostname", async () => {
    const verify = verifyWith(makeFakeSiteverify())
    expect(failure(await verify(localToken(), Action.make("other")))).toEqual(
      new TurnstileRejected({ reason: "action" }),
    )
    const elsewhere = fakeToken({ hostname: "evil.example.com", action })
    expect(failure(await verify(elsewhere))).toEqual(new TurnstileRejected({ reason: "hostname" }))
  })

  test("a wildcard allows subdomains, not the apex", async () => {
    const verify = verifyWith(makeFakeSiteverify(), ["*.example.com"])
    expect(Exit.isSuccess(await verify(fakeToken({ hostname: "Todo.Example.com", action })))).toBe(true)
    expect(failure(await verify(fakeToken({ hostname: "example.com", action })))).toEqual(
      new TurnstileRejected({ reason: "hostname" }),
    )
    expect(failure(await verify(fakeToken({ hostname: "badexample.com", action })))).toEqual(
      new TurnstileRejected({ reason: "hostname" }),
    )
  })

  test("refused tokens are rejected, and malformed ones never reach siteverify", async () => {
    const siteverify = makeFakeSiteverify()
    const verify = verifyWith(siteverify)
    expect(failure(await verify(testTokens.invalid))).toEqual(new TurnstileRejected({ reason: "invalid" }))
    expect(failure(await verify(testTokens.spent))).toEqual(new TurnstileRejected({ reason: "spent" }))
    expect(failure(await verify(""))).toEqual(new TurnstileRejected({ reason: "malformed" }))
    expect(failure(await verify(String.repeat(2049)("x")))).toEqual(new TurnstileRejected({ reason: "malformed" }))
    expect(siteverify.questions()).toHaveLength(2)
  })

  test("an outage is unavailable, not rejected, after one retry with the same idempotency key", async () => {
    const siteverify = makeFakeSiteverify()
    const verify = verifyWith(siteverify)
    expect(failure(await verify(testTokens.outage))).toEqual(new TurnstileUnavailable({ reason: "unreachable" }))
    const [first, retry] = siteverify.questions()
    expect(retry?.idempotency_key).toBe(first?.idempotency_key)
    expect(first?.idempotency_key).toBeString()
    expect(failure(await verify(testTokens.internalError))).toEqual(
      new TurnstileUnavailable({ reason: "internal-error" }),
    )
  })

  test("a wrong secret is unavailable", async () => {
    const verify = verifyWith(makeFakeSiteverify({ secret: "another" }))
    expect(failure(await verify(localToken()))).toEqual(new TurnstileUnavailable({ reason: "secret" }))
  })

  test("Cloudflare's test keys pass without hostname and action checks", async () => {
    const verify = verifyWith(makeFakeSiteverify())
    expect(Exit.isSuccess(await verify(testKeys.dummyToken))).toBe(true)
  })

  test("siteverify that does not answer in time is unavailable", async () => {
    const program = Effect.gen(function* () {
      const fiber = yield* Server.Turnstile.use((turnstile) =>
        turnstile.verify(testTokens.hang, action, Option.none()),
      ).pipe(Effect.forkChild)
      yield* TestClock.adjust("11 seconds")
      return yield* Fiber.await(fiber)
    })
    const exit = await program.pipe(Effect.provide([layerTest(), TestClock.layer()]), Effect.runPromise)
    expect(failure(exit)).toEqual(new TurnstileUnavailable({ reason: "timeout" }))
  })
})

describe("layer", () => {
  test("reads its config from the env and sends the visitor's IP", async () => {
    const siteverify = makeFakeSiteverify()
    const env = ConfigProvider.layer(
      ConfigProvider.fromUnknown({
        TURNSTILE_SECRET_KEY: testKeys.secretKey.passes,
        TURNSTILE_HOSTNAMES: "todo.example.com,localhost",
      }),
    )
    const request = HttpServerRequest.fromWeb(
      new Request("https://todo.example.com/api/todos", { headers: { "cf-connecting-ip": "203.0.113.7" } }),
    )
    const exit = await Server.verifyRequest(fakeToken({ hostname: "todo.example.com", action }), action).pipe(
      // The config is read when it verifies, from the caller's env.
      Effect.provide([Server.layer.pipe(Layer.provide(siteverifyClient(siteverify))), env]),
      Effect.provideService(HttpServerRequest.HttpServerRequest, request),
      Effect.runPromiseExit,
    )
    expect(Exit.isSuccess(exit)).toBe(true)
    expect(siteverify.questions()[0]?.remoteip).toBe("203.0.113.7")
  })

  test("missing config is unavailable, not rejected", async () => {
    const exit = await Server.Turnstile.use((turnstile) => turnstile.verify(localToken(), action, Option.none())).pipe(
      Effect.provide([
        Server.layer.pipe(Layer.provide(siteverifyClient())),
        ConfigProvider.layer(ConfigProvider.fromUnknown({})),
      ]),
      Effect.runPromiseExit,
    )
    expect(failure(exit)).toEqual(new TurnstileUnavailable({ reason: "config" }))
  })

  test("the secret stays redacted in its config", async () => {
    const options = await Server.config.pipe(
      Effect.provide(ConfigProvider.layer(ConfigProvider.fromUnknown({
        TURNSTILE_SECRET_KEY: "secret",
        TURNSTILE_HOSTNAMES: "a.example.com",
      }))),
      Effect.runPromise,
    )
    expect(Redacted.isRedacted(options.secret)).toBe(true)
    expect(Redacted.value(options.secret)).toBe("secret")
    expect(options.hostnames).toEqual(["a.example.com"])
  })
})
