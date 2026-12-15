import { Context, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { UiHttpApi } from "effect/ui"
import { Api } from "#shared/api"

export class TodoClient extends Context.Service<TodoClient, HttpApiClient.ForApi<typeof Api>>()("todo/ui/client/TodoClient") {
  static readonly layer = Layer.effect(TodoClient, Api.pipe(HttpApiClient.make))
}

/** The widget's site key, which never changes while the page is open. */
export class GetSettings extends UiHttpApi.QueryService<GetSettings>()("todo/GetSettings", {
  api: Api,
  client: TodoClient,
  group: "todos",
  endpoint: "settings",
  staleTime: "1 hour",
}) {}

export class ListTodos extends UiHttpApi.QueryService<ListTodos>()("todo/ListTodos", {
  api: Api,
  client: TodoClient,
  group: "todos",
  endpoint: "list",
  staleTime: "10 seconds",
}) {}

export class CreateTodo extends UiHttpApi.CommandService<CreateTodo>()("todo/CreateTodo", {
  api: Api,
  client: TodoClient,
  group: "todos",
  endpoint: "create",
  invalidates: () => [ListTodos],
}) {}

export class ToggleTodo extends UiHttpApi.CommandService<ToggleTodo>()("todo/ToggleTodo", {
  api: Api,
  client: TodoClient,
  group: "todos",
  endpoint: "toggle",
  invalidates: () => [ListTodos],
}) {}

export class RemoveTodo extends UiHttpApi.CommandService<RemoveTodo>()("todo/RemoveTodo", {
  api: Api,
  client: TodoClient,
  group: "todos",
  endpoint: "remove",
  invalidates: () => [ListTodos],
}) {}

/** Every query and Command, over the API client. */
export const clientLayer = Layer.mergeAll(
  GetSettings.layer,
  ListTodos.layer,
  CreateTodo.layer,
  ToggleTodo.layer,
  RemoveTodo.layer,
).pipe(Layer.provide(TodoClient.layer))
