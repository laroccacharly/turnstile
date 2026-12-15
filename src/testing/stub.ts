import { hangMillis, healthPath, siteverifyPath } from "./constants.ts"
import { makeFakeSiteverify, Reply, type FakeSiteverify, type FakeSiteverifyOptions } from "./siteverify.ts"

export interface StubOptions extends FakeSiteverifyOptions {
  readonly port: number
}

const respond = (reply: Reply) =>
  Reply.$match(reply, {
    Json: ({ status, body }) => Promise.resolve(Response.json(body, { status })),
    Hang: () => Bun.sleep(hangMillis).then(() => new Response("Gateway Timeout", { status: 504 })),
  })

const answerQuestion = (request: Request, fake: FakeSiteverify) =>
  request.text().then((body) => respond(fake.answer(body)))

/**
 * Serves a fake siteverify on `port`, for a Worker under `alchemy dev` whose `TURNSTILE_SITEVERIFY_URL` points to
 * `http://127.0.0.1:<port>/turnstile/v0/siteverify`. Answers `/health` once listening.
 */
export const serveSiteverify = (options: StubOptions) => {
  const fake = makeFakeSiteverify(options)
  return Bun.serve({
    port: options.port,
    idleTimeout: 30,
    fetch: (request) => {
      const { pathname } = new URL(request.url)
      if (pathname === healthPath) return new Response("ok")
      if (pathname !== siteverifyPath || request.method !== "POST") return new Response("Not found", { status: 404 })
      return answerQuestion(request, fake)
    },
  })
}
