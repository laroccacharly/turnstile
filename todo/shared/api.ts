import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api"
import { Token, TurnstileRejected, TurnstileUnavailable } from "turnstile/shared"
import { maxTitleLength } from "./constants.ts"

export const Todo = Schema.Struct({
  id: Schema.Int,
  title: Schema.String,
  done: Schema.Boolean,
})
export type Todo = typeof Todo.Type

export const Title = Schema.Trimmed.check(Schema.isNonEmpty(), Schema.isMaxLength(maxTitleLength))

export const NewTodo = Schema.Struct({ title: Title, token: Token })

export class TodoNotFound extends Schema.TaggedError<TodoNotFound, { readonly brand: unique symbol }>()(
  "TodoNotFound",
  { id: Schema.Int },
  { httpApiStatus: 404 },
) {}

const params = { id: Schema.NumberFromString.check(Schema.isInt()) }

export class TodosApi extends HttpApiGroup.make("todos").add(
  HttpApiEndpoint.get("settings", "/api/settings", { success: Schema.Struct({ siteKey: Schema.String }) }),
  HttpApiEndpoint.get("list", "/api/todos", { success: Schema.Array(Todo) }),
  // The one endpoint behind Turnstile: the token comes with the todo, and is spent on it.
  HttpApiEndpoint.post("create", "/api/todos", {
    payload: NewTodo,
    success: Todo,
    error: [TurnstileRejected, TurnstileUnavailable],
  }),
  HttpApiEndpoint.patch("toggle", "/api/todos/:id", {
    params,
    payload: Schema.Struct({ done: Schema.Boolean }),
    success: Todo,
    error: TodoNotFound,
  }),
  HttpApiEndpoint.delete("remove", "/api/todos/:id", { params, error: TodoNotFound }),
) {}

export class SystemApi extends HttpApiGroup.make("system").add(
  HttpApiEndpoint.get("health", "/health", { success: Schema.Struct({ status: Schema.String, version: Schema.String }) }),
) {}

export class Api extends HttpApi.make("todo").add(TodosApi).add(SystemApi) {}
