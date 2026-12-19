import { test, expect } from "@playwright/test"
import AxeBuilder from "@axe-core/playwright"
import { readFile } from "node:fs/promises"
test("replay withholds a missing update, recovers the source and exports the results of a fresh run", async ({
  page: p,
}) => {
  await p.goto("/proof")
  await p.waitForLoadState("networkidle")
  const requests: string[] = []
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url())
  })
  await expect(p.locator(".runSummary")).toHaveText("Run 1 · 66 of 66 checks passed")
  await expect(p.locator(".runStatus")).toContainText("Missing history")
  const row = p.locator(".resultLine").filter({ hasText: "B · Time" })
  await expect(row.locator("span").first()).toHaveText("Incomplete")
  await p.getByRole("button", { name: "Deliver D3" }).press("Enter")
  await expect(row.locator("span").first()).toContainText("D6 / M6")
  await expect(p.locator(".runStatus")).toContainText("All six fields")
  const order = p.getByRole("combobox", { name: "Delivery order", exact: true })
  await expect(order.locator("option")).toHaveCount(30)
  await order.selectOption("24")
  await expect(row.locator("span").first()).toContainText("16:00")
  await expect(row.locator("span").first()).toContainText("D3 / M3")
  await p.getByRole("button", { name: "Run again" }).click()
  await expect(p.locator(".runSummary")).toContainText("Run 2 · 66 of 66")
  const [file] = await Promise.all([
    p.waitForEvent("download"),
    p.getByRole("button", { name: "JSON" }).click(),
  ])
  const data = JSON.parse(await readFile(await file.path(), "utf-8"))
  expect(data.orders).toHaveLength(30)
  expect(data.notices.rows).toHaveLength(36)
  expect(data.orders[0].fields).toHaveLength(6)
  expect(data.orders[0].reads.B[0]).toBe("reconfirmed")
  expect(data.orders[24].reads.B[0]).toBe("changed")
  expect(data.notices.falseWarnings).toBe(0)
  expect(requests).toEqual([])
})
test("the notice controls expose expectations and actual results at phone and desktop widths", async ({
  page,
}) => {
  await page.goto("/proof")
  await page.waitForLoadState("networkidle")
  for (const tab of [/Delivery orders/, /Notice checks/]) {
    await page.getByRole("button", { name: tab }).click()
    for (const width of [320, 390, 740, 1366]) {
      await page.setViewportSize({ width, height: 820 })
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      ).toBeTruthy()
    }
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze()
    expect(result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
  }
  const filter = page.getByLabel("Filter notices")
  await expect(page.locator(".noticeItem")).toHaveCount(36)
  for (const [value, n] of [
    ["quiet", 24],
    ["warn", 12],
    ["miss", 0],
  ] as const) {
    await filter.selectOption(value)
    await expect(page.locator(".noticeItem")).toHaveCount(n)
  }
  await expect(page.getByText("No mismatches in these samples.")).toBeVisible()
})
