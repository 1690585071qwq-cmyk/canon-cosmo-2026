import { test, expect, type Page } from "@playwright/test"
import AxeBuilder from "@axe-core/playwright"

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true })
const confirm = async (p: Page) => {
  for (const label of ["Preview update", "Confirm update", "Done"]) await button(p, label).click()
}
const practice = async (p: Page) => {
  await p.getByRole("button", { name: /Quick guide/ }).click()
  await button(p, "Start guided round").click()
  await expect(p.getByRole("region", { name: "Guided challenge" })).toContainText("1 of 6")
}
const layout = async (p: Page) => {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1)
}
test.beforeEach(async ({ page }) => {
  await page.goto("/")
  await page.waitForLoadState("networkidle")
})

test("guided round · the wrong pin or an unopened citation cannot finish a separate copy", async ({
  page: p,
}) => {
  await button(p, "Teacher tools").click()
  await p.getByLabel("Time value").fill("19:43")
  await confirm(p)
  const calls: string[] = []
  p.on("request", (r) => calls.push(r.url()))
  await practice(p)
  const card = p.getByRole("region", { name: "Guided challenge" })
  await button(p, "Show Section B").click()
  await p.getByTestId("inline-time").click()
  await expect(card).toContainText("Who changed the room?")
  await p.getByTestId("inline-room").click()
  await expect(p.locator(".evidence mark")).toHaveText("B204")
  await button(p, "Check the rumor").click()
  await expect(p.locator(".notice")).toContainText("Unverified source")
  await expect(card).toContainText("A check leaves B at 16:00")
  await button(p, "Edit B’s time").click()
  await p.getByLabel("Time value").fill("18:35")
  await confirm(p)
  await button(p, "Repost for B").click()
  await expect(p.getByTestId("inline-time")).toContainText("18:35")
  await button(p, "Open teacher tools").click()
  await button(p, "Restore 14:00 for B").click()
  await confirm(p)
  await button(p, "Check earlier pin").click()
  await expect(p.locator(".auditCount")).toContainText("6 / 6")
  await p.getByLabel("Pin to check").selectOption("3")
  await p.getByRole("button", { name: /Trace this change/ }).click()
  await button(p, "Done").click()
  await expect(card).toContainText("6 of 6")
  await button(p, "Check earlier pin").click()
  await p.getByRole("button", { name: /Trace this change/ }).click()
  await expect(p.locator(".pinStep b")).toHaveText(["14:00", "16:00", "18:35", "14:00"])
  await button(p, "Done").click()
  await expect(card).toContainText("Challenge complete")
  await button(p, "Repost original").click()
  await expect(card).toContainText("Challenge complete")
  await button(p, "See both paths").click()
  await expect(p.getByTestId("trail-B").locator(".proofPath button")).toHaveText([
    "14:00",
    "16:00",
    "18:35",
    "14:00",
  ])
  await p.keyboard.press("Escape")
  await button(p, "Exit round").click()
  await expect(card).toHaveCount(0)
  await expect(p.getByTestId("source-time")).toContainText("19:43")
  expect(calls).toEqual([])
})

test("guided round · phone width, alternate edits, restart and return to a separate conflict", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 740 })
  await p.getByRole("button", { name: /Conflicting notices/ }).click()
  await practice(p)
  await layout(p)
  await button(p, "Teacher tools").click()
  await confirm(p)
  await expect(p.locator(".roundPanel")).toContainText("different path")
  await button(p, "Restart round").click()
  await button(p, "Show Section B").click()
  await button(p, "Open B204").focus()
  await p.keyboard.press("Enter")
  await expect(p.locator(".evidence")).toContainText("TA")
  await button(p, "Continue round").click()
  await expect(button(p, "Check the rumor")).toBeFocused()
  await expect(button(p, "Check the rumor")).toBeInViewport()
  await button(p, "Check the rumor").click()
  for (const width of [320, 390, 861, 1030]) {
    await p.setViewportSize({ width, height: 790 })
    await layout(p)
  }
  const scan = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze()
  expect(scan.violations.map((v) => v.id)).toEqual([])
  await button(p, "Edit B’s time").click()
  await button(p, "Switch to TA").click()
  await p.getByPlaceholder(/Paste a class/).fill("Room change for both sections. Please go to C309.")
  await confirm(p)
  await expect(p.locator(".roundPanel")).toContainText("different path")
  await button(p, "Exit round").click()
  await expect(p.locator(".branch")).toContainText("Conflicting notices")
  await expect(p.getByTestId("source-room")).toContainText("B204")
})
