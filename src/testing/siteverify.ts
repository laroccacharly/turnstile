import { Array, Data, Option, Schema } from "effect"
import { testKeys } from "../shared/constants.ts"
import { testTokens } from "./constants.ts"
import { readFakeToken } from "./token.ts"

/** The body the verifier sends. */
const Question = Schema.Struct({
  secret: Schema.String,
  response: Schema.String,
  idempotency_key: Schema.optionalKey(Schema.String),
  remoteip: Schema.optionalKey(Schema.String),
})
type Question = typeof Question.Type

const decodeQuestion = Schema.decodeUnknownOption(Schema.fromJsonString(Question))

/** How the fake answers: a status and a JSON body, or not in time. */
export type Reply = Data.TaggedEnum<{
  Json: { readonly status: number; readonly body: object }
  Hang: {}
}>
export const Reply = Data.taggedEnum<Reply>()

/** A fake siteverify: `answer` takes the request's body and replies as Cloudflare would. */
export interface FakeSiteverify {
  readonly answer: (body: string) => Reply
  /** The questions asked so far, newest last, without their secret. */
  readonly questions: () => ReadonlyArray<Omit<Question, "secret">>
}

export interface FakeSiteverifyOptions {
  /** The only secret it accepts: Cloudflare's always-passing test secret unless set, as `alchemy dev` gets. */
  readonly secret?: string
}

const refused = (code: string) => Reply.Json({ status: 200, body: { success: false, "error-codes": [code] } })

const fixedReplies: Record<string, Reply> = {
  [testTokens.invalid]: refused("invalid-input-response"),
  [testTokens.spent]: refused("timeout-or-duplicate"),
  [testTokens.internalError]: refused("internal-error"),
  [testTokens.outage]: Reply.Json({ status: 503, body: { error: "Service Unavailable" } }),
  [testTokens.hang]: Reply.Hang(),
}

// Cloudflare's own answer to its test keys' dummy token.
const testingKeyReply = Reply.Json({
  status: 200,
  body: { success: true, "error-codes": [], hostname: "example.com", metadata: { result_with_testing_key: true } },
})

/**
 * A fake siteverify, shared by `siteverifyClient` and the `turnstile-siteverify` stub. It passes the fake script's
 * tokens with the hostname and action they were issued for, so the verifier's real checks run, and refuses a token
 * sent twice unless with the same idempotency key, as Cloudflare does. `testTokens` reply in a set way.
 */
export const makeFakeSiteverify = (options: FakeSiteverifyOptions = {}): FakeSiteverify => {
  const secret = options.secret ?? testKeys.secretKey.passes
  const asked: Array<Question> = []
  const spentWith = new Map<string, string>()

  const firstUse = (question: Question) => {
    const key = question.idempotency_key ?? ""
    const previous = spentWith.get(question.response)
    spentWith.set(question.response, key)
    return previous === undefined || (key !== "" && previous === key)
  }

  const pass = (question: Question) =>
    Option.match(readFakeToken(question.response), {
      onNone: () => refused("invalid-input-response"),
      onSome: ({ hostname, action }) => {
        if (!firstUse(question)) return refused("timeout-or-duplicate")
        return Reply.Json({ status: 200, body: { success: true, "error-codes": [], hostname, action } })
      },
    })

  const reply = (question: Question) => {
    asked.push(question)
    if (question.secret !== secret) return refused("invalid-input-secret")
    const fixed = fixedReplies[question.response]
    if (fixed !== undefined) return fixed
    if (question.response === testKeys.dummyToken) return testingKeyReply
    return pass(question)
  }

  return {
    answer: (body) =>
      Option.match(decodeQuestion(body), {
        onNone: () => refused("bad-request"),
        onSome: reply,
      }),
    questions: () => Array.map(asked, ({ secret: _secret, ...question }) => question),
  }
}
