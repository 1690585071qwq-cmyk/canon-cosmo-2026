import { test, expect } from "@playwright/test"
import { readFile } from "node:fs/promises"
import AxeBuilder from "@axe-core/playwright"
import { blank } from "../../src/study/tasks"
const fixture = {
  version: "lab-1",
  code: "QATEST",
  group: "P",
  attempts: [
    {
      ...blank("X", "P"),
      planMs: 18221,
      sourceMs: 2510,
      chosen: 3,
      answers: { time: "15:00", room: "305", bring: "student ID" },
    },
    {
      ...blank("Y", "P"),
      planMs: 60000,
      timeout: true,
      sourceMs: 3380,
      chosen: 1,
      opened: true,
      answers: { time: "", room: "", bring: "sensitive example" },
    },
  ],
  difficulty: "",
}
const maint = {
  version: "maint-1",
  role: "Student volunteer",
  first: "pin",
  setupSeconds: { pin: null, canon: null },
  rows: Array.from({ length: 6 }, (_, i) => ({
    task: i < 3 ? "U" : "V",
    step: (i % 3) + 1,
    method: i < 3 ? "pin" : "canon",
    ms: i === 5 ? 180000 : 12000,
    help: false,
    manual: false,
    completed: i !== 5,
    errors: 0,
  })),
}
const file = (value: unknown, name = "test.json") => ({
  name,
  mimeType: "application/json",
  buffer: Buffer.from(JSON.stringify(value)),
})
test("facilitator review · local-only aggregate, privacy, denominators and invalid files", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto("/study/review")
  await page.waitForLoadState("networkidle")
  const requests: string[] = []
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url())
  })
  const input = page.getByLabel("Local exercise files")
  await input.setInputFiles([file(fixture), file(maint, "maintenance.json")])
  await expect(page.getByText("Same chat, same accurate pin")).toBeVisible()
  await expect(page.locator(".mainStats tbody tr").first().locator("td")).toHaveText(["1 / 1", "0 / 1"])
  await expect(page.locator(".mainStats tbody tr").nth(1).locator("td")).toHaveText(["1 / 1", "1 / 1"])
  await expect(page.getByText(/No time difference estimated/)).toBeVisible()
  await page.getByRole("button", { name: "X", exact: true }).click()
  await expect(page.locator(".mainStats tbody tr").first().locator("td")).toHaveText([
    "1 / 1",
    "Unmeasured",
  ])
  await page.getByText("Errors, omissions and tool use").click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  const download = page.waitForEvent("download")
  await page.getByText("Save private summary").click()
  const summary = await readFile(await (await download).path(), "utf8")
  expect(summary).not.toMatch(/QATEST|sensitive example|student ID/)
  expect(JSON.parse(summary).participants).toBe(1)
  expect(requests).toEqual([])
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze()
  expect(result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
  await page.getByText("Clear results").click()
  await expect(page.locator(".mainStats")).toHaveCount(0)
  await input.setInputFiles([file(fixture), file(fixture, "second.json")])
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Duplicate")
  await expect(page.locator(".mainStats")).toHaveCount(0)
  await input.setInputFiles(file({ code: "invalid" }))
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Invalid")
})
test("scope guard, ambiguous exam and simultaneous room changes stay recoverable", async ({ page }) => {
  await page.goto("/")
  await page.waitForLoadState("networkidle")
  const btn = (name: string) => page.getByRole("button", { name, exact: true })
  const area = page.getByPlaceholder(/Paste a class/)
  const dialog = page.getByRole("dialog")
  const errors: string[] = []
  page.on("pageerror", (e) => errors.push(e.message))
  await btn("Teacher tools").click()
  await area.fill("Section B final exam 15:30")
  await expect(dialog.getByRole("combobox", { name: "Event", exact: true })).toHaveValue("")
  await area.fill("Section B starts at 15:30")
  await dialog.getByRole("combobox", { name: "Section", exact: true }).selectOption("AB")
  await btn("Preview update").click()
  await expect(dialog.getByRole("alert")).toContainText("different section")
  await area.fill("Section B moves to Lab 417")
  await btn("Preview update").click()
  await btn("Confirm update").click()
  await btn("Done").click()
  await btn("Teacher tools").click()
  await area.fill("Section B moves to Lab 222")
  await btn("Preview update").click()
  await page.getByText("Test a failed or stale save").click()
  await btn("Simulate concurrent edit").click()
  await btn("Confirm update").click()
  await expect(dialog.getByRole("alert")).toContainText("out of date")
  expect(errors).toEqual([])
})
