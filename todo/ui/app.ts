import { Array, Option, Predicate, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Mount } from "effect/ui"
import { Html } from "effect/ui/html"
import { TurnstileWidget, WidgetEvent } from "turnstile/ui"
import { Title, type Todo } from "#shared/api"
import { addTodoAction, maxTitleLength } from "#shared/constants"
import { clientLayer, CreateTodo, GetSettings, ListTodos, RemoveTodo, ToggleTodo } from "./client.ts"
import { addProblems, listFailed, widgetFailed } from "./errors.ts"
import { TodoAppMessage as M, TodoAppModel, type AddProblem } from "./messages.ts"

type H = Html.H<typeof M.Type>

const isTitle = Schema.is(Title)

const widgetMessage = WidgetEvent.$match({
  Solved: ({ token }) => M.SolvedTurnstile({ token }),
  Expired: () => M.ExpiredTurnstile(),
  Failed: () => M.FailedTurnstile(),
})

// Decoded by the API client from the Worker's answer, by tag.
const problemOf = (error: object): AddProblem => {
  if (Predicate.isTagged(error, "TurnstileRejected")) return "rejected"
  if (Predicate.isTagged(error, "TurnstileUnavailable")) return "unavailable"
  return "failed"
}

// The token goes with this submission only, so a new widget replaces the spent one at once.
const spendToken = (model: TodoAppModel) => ({ ...model, token: Option.none(), round: model.round + 1 })

const turnstileView = (h: H, model: TodoAppModel, siteKey: string) => {
  if (model.widgetFailed) {
    return h.p
      .attr("role", "alert")
      .children(widgetFailed, " ", h.button.on("click", M.ClickedRetryVerification()).children("Retry verification"))
  }
  return h.div
    .key(`turnstile-${model.round}`)
    .class("turnstile")
    .attr("data-testid", "turnstile")
    .onMount(TurnstileWidget({ sitekey: siteKey, action: addTodoAction }).pipe(Mount.map(widgetMessage)))
}

const doneClass = (todo: Todo) => {
  if (todo.done) return "done"
  return ""
}

const addLabel = (adding: boolean) => {
  if (adding) return "Adding…"
  return "Add"
}

const todoView = (h: H, todo: Todo) =>
  h.li.key(String(todo.id)).class(doneClass(todo)).children(
    h.label(
      h.input.attr("type", "checkbox").checked(todo.done).on("change", M.ClickedToggle({ id: todo.id, done: !todo.done })),
      todo.title,
    ),
    h.button.attr("aria-label", `Delete ${todo.title}`).on("click", M.ClickedDelete({ id: todo.id })).children("×"),
  )

const listView = (h: H, todos: ReadonlyArray<Todo>) => {
  if (todos.length === 0) return h.p.class("muted").children("Nothing to do yet.")
  return h.ul.attr("aria-label", "Todos").children(Array.map(todos, (todo) => todoView(h, todo)))
}

export const TodoApp = Html.component({
  name: "TodoApp",
  model: TodoAppModel,
  message: M,
  queries: {
    settings: { query: GetSettings, args: () => ({}) },
    todos: { query: ListTodos, args: () => ({}) },
  },
})
  .make({
    init: () => ({
      title: "",
      round: 0,
      token: Option.none(),
      widgetFailed: false,
      problem: Option.none(),
    }),
    update: {
      UpdatedTitle: ($, { title }) => $.evolve({ title }),
      SubmittedTodoForm: ($) => {
        const { title, token } = $.model
        if (Option.isNone(token) || !isTitle(title)) return $.model
        return $.set({ ...spendToken($.model), problem: Option.none() }).run(
          CreateTodo.make({ payload: { title, token: token.value } }).pipe(
            Command.match({
              onSuccess: () => M.SucceededCreateTodo(),
              onFailure: (error) => M.FailedCreateTodo({ problem: problemOf(error) }),
            }),
          ),
        )
      },
      SolvedTurnstile: ($, { token }) => $.evolve({ token: Option.some(token), widgetFailed: false }),
      ExpiredTurnstile: ($) => $.evolve({ token: Option.none() }),
      FailedTurnstile: ($) => $.evolve({ token: Option.none(), widgetFailed: true }),
      ClickedRetryVerification: ($) => $.set({ ...spendToken($.model), widgetFailed: false }),
      SucceededCreateTodo: ($) => $.evolve({ title: "" }),
      FailedCreateTodo: ($, { problem }) => $.evolve({ problem: Option.some(problem) }),
      ClickedToggle: ($, { id, done }) =>
        $.run(ToggleTodo.make({ params: { id }, payload: { done } }).pipe(Command.match({
          onSuccess: () => M.CompletedChangeTodo(),
          onFailure: () => M.CompletedChangeTodo(),
        }))),
      ClickedDelete: ($, { id }) =>
        $.run(RemoveTodo.make({ params: { id } }).pipe(Command.match({
          onSuccess: () => M.CompletedChangeTodo(),
          onFailure: () => M.CompletedChangeTodo(),
        }))),
      CompletedChangeTodo: ($) => $.model,
    },
    view: (h, model) => {
      const adding = h.isRunning(CreateTodo)
      const canAdd = Option.isSome(model.token) && isTitle(model.title) && !adding
      return h.main.class("app").children(
        h.h1("To-do"),
        h.p.class("lede").children("Adding a todo takes a Turnstile check. Each check is good for one todo."),
        h.form.on("submit", M.SubmittedTodoForm()).children(
          h.input
            .attrs({ "aria-label": "New todo", placeholder: "What needs doing?", maxlength: String(maxTitleLength) })
            .value(model.title)
            .on("input", ({ value }) => M.UpdatedTitle({ title: value })),
          h.button.attr("type", "submit").disabled(!canAdd).children(addLabel(adding)),
        ),
        AsyncResult.match(h.queries.settings, {
          onInitial: () => h.p.class("muted").children("Loading the check…"),
          onFailure: () => h.p.attr("role", "alert").children(widgetFailed),
          onSuccess: ({ value }) => turnstileView(h, model, value.siteKey),
        }),
        Option.match(model.problem, {
          onNone: () => false,
          onSome: (problem) => h.p.attr("role", "alert").children(addProblems[problem]),
        }),
        AsyncResult.match(h.queries.todos, {
          onInitial: () => h.p.class("muted").children("Loading…"),
          onFailure: () => h.p.attr("role", "alert").children(listFailed),
          onSuccess: ({ value }) => listView(h, value),
        }),
      )
    },
  })
  .pipe(Component.provide(clientLayer))
