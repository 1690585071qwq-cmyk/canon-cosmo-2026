import { test, expect, type Page } from "@playwright/test"
import AxeBuilder from "@axe-core/playwright"

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true })
const editor = (p: Page) => p.getByRole("dialog")
const message = (p: Page) => p.getByPlaceholder(/Paste a class/)
const time = (p: Page) => p.getByLabel("Time value")
const timeChosen = (p: Page) => p.getByRole("checkbox", { name: "Time", exact: true })
const verified = (p: Page) => p.getByRole("checkbox", { name: /I verified/ })
test.beforeEach(async ({ page }) => {
  await page.goto("/")
  await page.waitForLoadState("networkidle")
  await button(page, "Teacher tools").click()
})
test("an unchanged exam time never preselects security check-in but the room can still change", async ({
  page: p,
}) => {
  await message(p).fill("B 班 15:20 开始安检，考试时间不变。教室改到 C408。")
  await expect(time(p)).toHaveValue("")
  await expect(timeChosen(p)).not.toBeChecked()
  await expect(p.getByLabel("Room value")).toHaveValue("C408")
  await expect(editor(p)).toContainText("exam time is unchanged")
  await button(p, "Preview update").click()
  await expect(editor(p).locator(".change")).toHaveCount(1)
  await expect(editor(p).locator(".change")).toContainText("Room")
  await button(p, "Confirm update").click()
  await button(p, "Done").click()
  await expect(p.locator("#clock-B")).toHaveText("16:00")
  await expect(p.getByTestId("source-room")).toContainText("C408")
})
test("English and Chinese start and end times in one sentence use only the start", async ({
  page: p,
}) => {
  for (const text of [
    "Section B: the exam starts at 15:45 and ends at 17:45.",
    "B 班考试 １５：４５ 开始、１７：４５ 结束。",
  ]) {
    await message(p).fill(text)
    await expect(time(p)).toHaveValue("15:45")
    await expect(timeChosen(p)).toBeChecked()
    await expect(verified(p)).toHaveCount(0)
    await button(p, "Preview update").click()
    await expect(editor(p).locator(".change")).toContainText("15:45")
    await expect(editor(p).locator(".change")).not.toContainText("17:45")
    if (text.startsWith("Section")) await button(p, "Edit fields").click()
  }
  await button(p, "Confirm update").click()
  await button(p, "Done").click()
  await expect(p.locator("#clock-A")).toHaveText("14:00")
  await expect(p.locator("#clock-B")).toHaveText("15:45")
  await p.getByTestId("source-time").click()
  await expect(p.locator(".evidence")).toContainText("１５：４５")
})
test("mobile · a separately verified start survives preview and is labelled on the decision", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 375, height: 812 })
  await message(p).fill("B 班 15:20 开始安检，考试时间不变。")
  await button(p, "Edit fields").click()
  await time(p).fill("15:45")
  await button(p, "Preview update").click()
  await expect(verified(p)).toBeFocused()
  await expect(verified(p)).toBeInViewport({ ratio: 1 })
  expect(
    await verified(p).evaluate((el) => {
      const rect = el.getBoundingClientRect()
      return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) === el
    }),
  ).toBe(true)
  await expect(editor(p).getByRole("alert")).toContainText("exam start")
  await verified(p).press("Space")
  await expect(verified(p)).toBeChecked()
  await time(p).fill("15:35")
  await expect(verified(p)).not.toBeChecked()
  await verified(p).check()
  await expect(editor(p).getByRole("alert")).toHaveCount(0)
  await button(p, "Preview update").click()
  await expect(editor(p)).toContainText("Manual exam start")
  await expect(editor(p)).toContainText("15:20 开始安检")
  await expect(editor(p).locator(".change")).toContainText("15:35")
  await expect(p.locator("#clock-B")).toHaveText("16:00")
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await button(p, "Confirm update").click()
  await button(p, "Done").click()
  await expect(p.locator("#clock-B")).toHaveText("15:35")
  await expect(p.locator("#clock-A")).toHaveText("14:00")
  await p.getByTestId("source-time").click()
  await expect(p.locator(".evidence")).toContainText("Manually confirmed")
  await expect(p.locator(".evidence q mark")).toHaveCount(0)
  await expect(p.locator(".evidence")).toContainText("entered separately")
})
test("switching roles or replacing the post clears a manual verification", async ({ page: p }) => {
  await message(p).fill("Section B: seats assigned at 15:40.")
  await time(p).fill("15:45")
  await verified(p).check()
  await button(p, "Switch to TA").click()
  await expect(verified(p)).toHaveCount(0)
  await button(p, "Preview update").click()
  await expect(editor(p).getByRole("alert")).toContainText("permission")
  await button(p, "Switch to teacher").click()
  await expect(verified(p)).not.toBeChecked()
  await verified(p).check()
  await message(p).fill("Section B: the bus departs at 15:10.")
  await expect(time(p)).toHaveValue("")
  await time(p).fill("15:45")
  await expect(verified(p)).not.toBeChecked()
  const issues = await new AxeBuilder({ page: p })
    .include("dialog")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze()
  expect(issues.violations.map((x) => x.id)).toEqual([])
})
