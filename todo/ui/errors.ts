import type { AddProblem } from "./messages.ts"

export const addProblems: Record<AddProblem, string> = {
  rejected: "Verification failed. Complete the check again, then add the todo.",
  unavailable: "Verification is unavailable right now. Try again in a moment.",
  failed: "Could not add the todo. Try again.",
}

export const widgetFailed = "The verification check could not load."
export const listFailed = "Could not load the list."
