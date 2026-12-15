import { Effect, Schema } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { type SqlError, SqlClient } from "effect/sql"
import { remoteIp, siteKey, Turnstile } from "turnstile/server"
import { Api, TodoNotFound, type Todo } from "#shared/api"
import { addTodoAction, listLimit } from "#shared/constants"

const Row = Schema.Struct({ id: Schema.Int, title: Schema.String, done: Schema.BooleanFromBit })
const decodeRows = Schema.decodeUnknownEffect(Schema.Array(Row))

const one = (id: number) => (rows: ReadonlyArray<Todo>) =>
  Effect.fromNullishOr(rows[0]).pipe(Effect.mapError(() => new TodoNotFound({ id })))

/** The to-do list's endpoints. Adding a todo spends a Turnstile token; changing one does not. */
export const TodosHandlers = HttpApiBuilder.group(
  Api,
  "todos",
  Effect.fn("TodosHandlers")(function* (handlers) {
    const sql = yield* SqlClient.SqlClient
    const turnstile = yield* Turnstile
    const query = (statement: Effect.Effect<ReadonlyArray<object>, SqlError.SqlError>) =>
      statement.pipe(Effect.flatMap(decodeRows), Effect.orDie)
    return handlers
      .handle("settings", () => siteKey.pipe(Effect.orDie, Effect.map((key) => ({ siteKey: key }))))
      .handle("list", () => query(sql`SELECT id, title, done FROM todos ORDER BY id DESC LIMIT ${listLimit}`))
      .handle("create", ({ payload, request }) =>
        turnstile.verify(payload.token, addTodoAction, remoteIp(request)).pipe(
          Effect.andThen(query(sql`INSERT INTO todos (title) VALUES (${payload.title}) RETURNING id, title, done`)),
          Effect.flatMap((rows) => Effect.fromNullishOr(rows[0]).pipe(Effect.orDie)),
        ),
      )
      .handle("toggle", ({ params, payload }) =>
        query(sql`UPDATE todos SET done = ${Number(payload.done)} WHERE id = ${params.id} RETURNING id, title, done`).pipe(
          Effect.flatMap(one(params.id)),
        ),
      )
      .handle("remove", ({ params }) =>
        query(sql`DELETE FROM todos WHERE id = ${params.id} RETURNING id, title, done`).pipe(
          Effect.flatMap(one(params.id)),
          Effect.asVoid,
        ),
      )
  }),
)
