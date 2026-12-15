import { expect, test, type Page } from "@playwright/test"
import { fakeToken, fakeWidget, routeTurnstile, testKeys, testTokens } from "turnstile/playwright"

const add = async (page: Page, title: string) => {
  await page.getByLabel("New todo").fill(title)
  await page.getByRole("button", { name: "Add" }).click()
}

let count = 0
// Each run starts on a new stage, so its database is empty.
const unique = (title: string) => `${title} #${++count}`

test("each todo takes a check, with the site key and action the Worker requires", async ({ page }) => {
  await routeTurnstile(page)
  await page.goto("/")
  const title = unique("Buy milk")
  await add(page, title)
  await expect(page.getByRole("list", { name: "Todos" })).toContainText(title)
  const widget = fakeWidget(page)
  await expect.poll(async () => (await widget.renders()).length).toBe(2)
  expect((await widget.renders())[0]).toMatchObject({ sitekey: testKeys.siteKey.passes, action: "add_todo" })
  expect(await widget.live()).toHaveLength(1)
})

test("a rejected token asks for a new check, and the new one passes", async ({ page }) => {
  await routeTurnstile(page, { autoSolve: false })
  await page.goto("/")
  const widget = fakeWidget(page)
  await widget.issue(testTokens.invalid)
  const title = unique("Rejected first")
  await add(page, title)
  await expect(page.getByRole("alert")).toContainText("Verification failed")
  await widget.solve()
  await page.getByRole("button", { name: "Add" }).click()
  await expect(page.getByRole("list", { name: "Todos" })).toContainText(title)
})

test("the Worker checks the action and spends each token once", async ({ page }) => {
  await routeTurnstile(page, { autoSolve: false })
  await page.goto("/")
  const widget = fakeWidget(page)
  await widget.issue(fakeToken({ hostname: "localhost", action: "another_action" }))
  await add(page, unique("Wrong action"))
  await expect(page.getByRole("alert")).toContainText("Verification failed")

  const token = fakeToken({ hostname: "localhost", action: "add_todo" })
  await widget.issue(token)
  const first = unique("First use")
  await add(page, first)
  await expect(page.getByRole("list", { name: "Todos" })).toContainText(first)
  await widget.issue(token)
  await add(page, unique("Replayed"))
  await expect(page.getByRole("alert")).toContainText("Verification failed")
})

test("an outage says so, rather than calling the visitor a bot", async ({ page }) => {
  await routeTurnstile(page, { autoSolve: false })
  await page.goto("/")
  const widget = fakeWidget(page)
  await widget.issue(testTokens.outage)
  await add(page, unique("During an outage"))
  await expect(page.getByRole("alert")).toContainText("unavailable")
})

test("an expired token disables adding until the widget solves again", async ({ page }) => {
  await routeTurnstile(page, { autoSolve: false })
  await page.goto("/")
  const widget = fakeWidget(page)
  await page.getByLabel("New todo").fill("Expiring")
  const addButton = page.getByRole("button", { name: "Add" })
  await expect(addButton).toBeDisabled()
  await expect.poll(async () => (await widget.live()).length).toBe(1)
  await widget.solve()
  await expect(addButton).toBeEnabled()
  await widget.expire()
  await expect(addButton).toBeDisabled()
})

test("a script that fails to load offers a retry that loads it again", async ({ page }) => {
  await routeTurnstile(page, { failedLoads: 1 })
  await page.goto("/")
  await expect(page.getByRole("alert")).toContainText("could not load")
  await page.getByRole("button", { name: "Retry verification" }).click()
  await page.getByLabel("New todo").fill(unique("After a retry"))
  await expect(page.getByRole("button", { name: "Add" })).toBeEnabled()
})
