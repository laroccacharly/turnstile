// The one check no automated test can make: a person solves a real challenge and adds a todo, which the test then
// finds in the Worker's list after a reload, and deletes again. Only the browser talks to the app, so the host
// resolver rules reach every request.

import { expect, test, type Page } from "@playwright/test"
import { Array, String } from "effect"

const todoTitles = (page: Page) => page.getByRole("list", { name: "Todos" }).getByRole("listitem").allInnerTexts()

const listLoaded = async (page: Page) => {
  await expect(page.getByText("Loading…")).toHaveCount(0)
}

const titlesNow = async (page: Page) => {
  await listLoaded(page)
  // Each item ends with its delete button, ×.
  return Array.map(await todoTitles(page), (text) => String.trim(String.replace(/×$/u, "")(text)))
}

test("a person passes the real check and adds a todo", async ({ page }) => {
  await page.goto("/")
  const before = await titlesNow(page)
  // oxlint-disable-next-line effecttsgo/global-console -- tells the person at the terminal what to do
  console.log("In the browser window: type a todo, solve the check if one shows, then press Add.")

  let added: ReadonlyArray<string> = []
  await expect
    .poll(async () => {
      added = Array.filter(await titlesNow(page), (title) => !Array.contains(before, title))
      return added.length
    }, { timeout: test.info().timeout, intervals: [1_000] })
    .toBeGreaterThan(0)

  const [title] = added
  if (title === undefined) return
  await page.reload()
  await expect(page.getByRole("list", { name: "Todos" })).toContainText(title)
  await page.getByRole("button", { name: `Delete ${title}` }).click()
  await expect(page.getByRole("button", { name: `Delete ${title}` })).toHaveCount(0)
})
