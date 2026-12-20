import { test, expect, type Page } from "@playwright/test"
import AxeBuilder from "@axe-core/playwright"
const press = (p: Page, name: string) =>
  (name === "Check a saved pin" ? p.getByRole("dialog") : p)
    .getByRole("button", { name, exact: true })
    .click()
const audit = (p: Page) => p.getByRole("main").getByRole("button", { name: "Check a saved pin" }).click()
test.beforeEach(async ({ page }) => {
  await page.goto("/")
  await page.waitForLoadState("networkidle")
})
test("a pin saved before the split changes from one wrong time to one outdated reference", async ({
  page: p,
}) => {
  const requests: string[] = []
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url())
  })
  await audit(p)
  await expect(p.locator(".auditCount")).toContainText("5 / 6")
  await expect(p.locator(".auditDiff")).toContainText("Value changed")
  await p.locator(".earlierPin summary").click()
  const pin = await p.locator(".earlierPin pre").innerText()
  for (const s of [
    "Done",
    "Teacher tools",
    "Restore 14:00 for B",
    "Preview update",
    "Confirm update",
    "Check a saved pin",
  ])
    await press(p, s)
  await expect(p.locator(".auditCount")).toContainText("6 / 6")
  await expect(p.locator(".auditDiff")).toContainText("New source")
  await expect(p.locator(".auditDiff")).toContainText("14:00 (D1)")
  await expect(p.locator(".auditDiff")).toContainText("14:00 (D6)")
  const timeline = p.locator(".pinEvidence")
  await timeline.getByRole("button", { name: /Trace this change/ }).click()
  await expect(timeline.locator(".pinStep b")).toHaveText(["14:00", "16:00", "14:00"])
  await expect(timeline.locator("mark")).toHaveText(["14:00", "16:00", "14:00"])
  await expect(timeline.locator(".proofText").last()).toContainText("M6")
  await timeline.getByRole("button", { name: /Hide evidence/ }).click()
  await press(p, "Review all six fields")
  await expect(p.locator(".auditDiff")).toHaveCount(6)
  await p.getByLabel("Pin to check").selectOption("0")
  await p.getByLabel("Saved pin text").fill(pin.replace("14:00", "18:00"))
  await expect(p.locator(".formError")).toContainText("Cannot match")
  await expect(p.locator(".auditCount")).toHaveCount(0)
  await p.getByLabel("Saved pin text").fill(pin)
  await expect(p.locator(".auditDiff")).toContainText("New source")
  await press(p, "Current summary")
  const recent = await p.locator("pre.pin").innerText()
  await press(p, "Done")
  await press(p, "Check a message")
  await p.getByPlaceholder(/Paste a class/).fill(recent)
  await press(p, "Check saved pin")
  await expect(p.locator(".auditCount")).toContainText("All six references match")
  await press(p, "Done")
  await press(p, "Teacher tools")
  await p.getByPlaceholder(/Paste a class/).fill(pin)
  await expect(p.getByRole("button", { name: "Preview update" })).toBeDisabled()
  expect(requests).toEqual([])
})
test("saved pin reviews fit compact screens and keep a held field unresolved", async ({ page: p }) => {
  await p.getByRole("button", { name: /Conflicting notices/ }).click()
  for (const s of [
    "Flag discrepancy",
    "Preview discrepancy",
    "Confirm discrepancy",
    "Compare sections",
    "Check a saved pin",
  ])
    await press(p, s)
  await expect(p.locator(".auditDiff")).toContainText("Ask the lead")
  await p.getByLabel("Pin to check").selectOption("4")
  await expect(p.locator(".auditCount")).toContainText("5 / 6")
  await p.getByRole("button", { name: /Trace this change/ }).click()
  await expect(p.locator(".pinStep b")).toHaveText(["16:00", "15:00"])
  await expect(p.locator(".pinStep span")).toHaveText(["Saved copy · On hold", "Disputed · On hold"])
  await p.locator(".earlierPin summary").click()
  await press(p, "Review all six fields")
  for (const width of [320, 390, 744, 1366]) {
    await p.setViewportSize({ width, height: 740 })
    const overflow = await p.evaluate(() =>
      [
        document.documentElement,
        ...document.querySelectorAll("dialog,.pinAudit,.auditDiff,.pin,.pinActions"),
      ]
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => el.tagName + "." + el.className),
    )
    expect(overflow, width.toString()).toEqual([])
  }
  const audit = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze()
  expect(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
})
