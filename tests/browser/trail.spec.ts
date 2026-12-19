import { test, expect, type Page } from "@playwright/test"
import AxeBuilder from "@axe-core/playwright"

const press = (p: Page, name: string) => p.getByRole("button", { name, exact: true }).click()
const open = (p: Page) => press(p, "Compare sections")
const head = (p: Page, s: string) => p.getByTestId("trail-" + s).locator(".trailNow strong")
const proof = (p: Page, s: string) => p.getByTestId("trail-" + s).locator(".proofText")
const confirm = async (p: Page) => {
  for (const name of ["Preview update", "Confirm update", "Done"]) await press(p, name)
}
test.beforeEach(async ({ page }) => {
  await page.goto("/")
  await page.waitForLoadState("networkidle")
})
test("one repost, two paths · arbitrary time, earlier evidence and restore while the pin stays accurate", async ({
  page: p,
}) => {
  const requests: string[] = []
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url())
  })
  await expect(p.locator("#clock-A")).toHaveText("14:00")
  await expect(p.locator("#clock-B")).toHaveText("16:00")
  await open(p)
  await expect(head(p, "B")).toHaveText("16:00")
  await press(p, "Room")
  await expect(proof(p, "A")).toContainText("TA · M2")
  await expect(proof(p, "B")).toContainText("TA · M2")
  await press(p, "Materials")
  await expect(proof(p, "B")).toContainText("Teacher · M1")
  await press(p, "Time")
  await press(p, "Edit as teacher")
  await p.getByLabel("Time value").fill("18:35")
  await confirm(p)
  await press(p, "Repost original")
  await press(p, "Teacher tools")
  await press(p, "Restore 14:00 for B")
  await confirm(p)
  await open(p)
  await expect(p.getByRole("heading", { name: "Same time, different decisions" })).toBeVisible()
  await expect(proof(p, "A")).toContainText("Teacher · M1")
  await expect(proof(p, "B")).toContainText("my 18:35 update")
  await expect(p.getByTestId("trail-B").locator(".proofPath button")).toHaveText([
    "14:00",
    "16:00",
    "18:35",
    "14:00",
  ])
  await p.getByTestId("path-B-2").click()
  await expect(proof(p, "B")).toContainText("Manually confirmed")
  await expect(head(p, "B")).toHaveText("14:00")
  await p.getByTestId("path-B-0").click()
  await expect(proof(p, "B")).toContainText("M1")
  await expect(p.getByTestId("trail-B")).toContainText("superseded")
  await p.locator(".realPin summary").click()
  await expect(p.locator("pre.pin")).toContainText("D1")
  await expect(p.locator("pre.pin")).toContainText("U5")
  await expect(p.locator("pre.pin")).not.toContainText("18:35")
  await p.keyboard.press("Escape")
  await expect(p.getByRole("button", { name: "Compare sections" })).toBeFocused()
  expect(requests).toEqual([])
})
test("time on hold withholds the answer in switch, comparison and shared pin", async ({ page: p }) => {
  await p.getByRole("button", { name: /Conflicting notices/ }).click()
  for (const name of ["Flag discrepancy", "Preview discrepancy", "Confirm discrepancy"])
    await press(p, name)
  await expect(p.locator("#clock-B")).toHaveText("On hold")
  await open(p)
  await expect(head(p, "A")).toHaveText("14:00")
  await expect(head(p, "B")).toHaveText("On hold")
  await expect(proof(p, "B")).toHaveCount(2)
  await p.locator(".realPin summary").click()
  await expect(p.locator(".realPin pre")).not.toContainText("16:00")
  await press(p, "Room")
  await expect(head(p, "B")).toHaveText("B204")
  await press(p, "Done")
})
test("the comparison remains keyboard accessible and fits phone widths including its modal", async ({
  page: p,
}) => {
  await open(p)
  await p.locator(".realPin summary").click()
  for (const width of [320, 390, 744, 1366]) {
    await p.setViewportSize({ width, height: 790 })
    for (const tab of ["Time", "Materials", "Room"]) {
      await press(p, tab)
      const overflow = await p.evaluate(() =>
        [
          document.documentElement,
          ...document.querySelectorAll("dialog, .sectionCompare,.trailCard,.pin"),
        ]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.tagName + "." + el.className),
      )
      expect(overflow, width + " " + tab).toEqual([])
    }
  }
  const result = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze()
  expect(result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
})
