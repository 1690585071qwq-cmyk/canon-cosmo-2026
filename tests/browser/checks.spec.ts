import { test, expect, type Page } from "@playwright/test"

const press = (p: Page, name: string) => p.getByRole("button", { name, exact: true }).click()
const box = (p: Page) => p.getByRole("dialog")
test.beforeEach(async ({ page }) => {
  await page.goto("/")
  await page.waitForLoadState("networkidle")
})

test("teaching draft follows a custom time and never quotes an abandoned example", async ({ page }) => {
  await press(page, "Teacher tools")
  await page.getByLabel("Time value").fill("18:35")
  await press(page, "Preview update")
  await expect(box(page)).not.toContainText("15:30", { timeout: 900 })
  await press(page, "Confirm update")
  await press(page, "Done")
  await page.getByTestId("source-time").click()
  await expect(page.locator(".evidence")).toContainText("18:35")
  await expect(page.locator(".evidence")).not.toContainText("15:30")
})
test("a full notice only previews changed fields, preserving the room’s TA source", async ({ page }) => {
  await press(page, "Teacher tools")
  await page
    .getByPlaceholder(/Paste a class/)
    .fill("Section B starts at 18:25 in B204. Bring one A4 sheet.")
  await press(page, "Preview update")
  await expect(box(page).locator(".change")).toHaveCount(1, { timeout: 1200 })
  await expect(box(page).locator(".change")).toContainText("18:25")
  await press(page, "Confirm update")
  await press(page, "Done")
  await page.getByTestId("source-room").click()
  await expect(page.locator(".evidence")).toContainText("M2")
  await expect(page.getByTestId("source-time")).toContainText("18:25")
})
test("the wrong date cannot become a confirmed change by selecting the midterm", async ({ page }) => {
  await press(page, "Teacher tools")
  await page.getByPlaceholder(/Paste a class/).fill("Section B starts on Jan 16 at 15:30.")
  await expect(box(page).getByRole("combobox", { name: "Event", exact: true })).toHaveValue("", {
    timeout: 1000,
  })
  await box(page).getByRole("combobox", { name: "Event", exact: true }).selectOption("midterm")
  await page.getByLabel("Time value").fill("15:30")
  await press(page, "Preview update")
  await expect(box(page).getByRole("alert")).toContainText(/date/i)
  await expect(box(page).getByRole("button", { name: "Confirm update" })).toHaveCount(0)
  await press(page, "Cancel")
  await page.getByRole("button", { name: "Section B 16:00", exact: true }).click()
  await expect(page.getByTestId("source-time")).toContainText("16:00")
})
