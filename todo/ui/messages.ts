import { Schema } from "effect"
import { UiSchema } from "effect/ui"

/** Why adding a todo failed, as the form tells the user. */
export const AddProblem = Schema.Literals(["rejected", "unavailable", "failed"])
export type AddProblem = typeof AddProblem.Type

export const TodoAppModel = Schema.Struct({
  title: Schema.String,
  // Counts the widgets shown: a token works once, so every submission brings a new widget.
  round: Schema.Int,
  token: Schema.Option(Schema.String),
  widgetFailed: Schema.Boolean,
  problem: Schema.Option(AddProblem),
})
export type TodoAppModel = typeof TodoAppModel.Type

export const TodoAppMessage = UiSchema.TaggedEnum({
  UpdatedTitle: { title: Schema.String },
  SubmittedTodoForm: {},
  SolvedTurnstile: { token: Schema.String },
  ExpiredTurnstile: {},
  FailedTurnstile: {},
  ClickedRetryVerification: {},
  SucceededCreateTodo: {},
  FailedCreateTodo: { problem: AddProblem },
  ClickedToggle: { id: Schema.Int, done: Schema.Boolean },
  ClickedDelete: { id: Schema.Int },
  CompletedChangeTodo: {},
})
