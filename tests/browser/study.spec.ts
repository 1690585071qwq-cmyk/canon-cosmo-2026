import { test, expect, type Page } from "@playwright/test"
import { readFile } from "node:fs/promises"
import { pinText, maintenance } from "../../src/study/maintain"
import { score } from "../../src/study/tasks"

async function download(page: Page) {
  const file = page.waitForEvent("download")
  await page.getByText("Export anonymous file").click()
  return JSON.parse(await readFile(await (await file).path(), "utf8"))
}
async function prepare(page: Page) {
  await page.goto("/study")
  await page.waitForLoadState("networkidle")
  await page.getByLabel("Anonymous code").fill("TEST")
  await page.getByRole("checkbox").check()
  await page.getByText("Start practice").click()
  await expect(page.getByRole("timer")).toBeVisible()
  await page.getByText("Lock plan").click()
  await page.locator(".labHeading").getByText("Post 3").click()
  await page.getByText("Select post 3").click()
  await page.getByText("Start task X").click()
}
test("study · equal chat, locked plan, independent verification, export and no practice results", async ({
  page,
}) => {
  await prepare(page)
  await expect(page.locator(".chatLog>div")).toHaveCount(24)
  await expect(page.getByText("Check repost")).toHaveCount(0)
  await page.getByText("Accurate pin").click()
  await expect(page.locator(".pinStudy")).toContainText("Room 305")
  for (const [name, answer] of [
    ["Time", "15:00"],
    ["Room", "305"],
    ["Materials", "student ID"],
  ])
    await page.getByLabel(name, { exact: true }).fill(answer)
  await page.getByText("Lock plan").click()
  await expect(page.getByLabel("Room", { exact: true })).toHaveCount(0)
  await page.locator(".pinStudy").getByText("Post 3").click()
  await page.getByText("Select post 3").click()
  await page.getByText("Start task Y").click()
  await page.getByText("Check repost").click()
  await expect(page.locator(".pinStudy")).not.toContainText("09:00")
  await page.getByRole("button", { name: "A", exact: true }).click()
  await expect(page.locator(".pinStudy")).toContainText("09:00")
  await page.getByText("Lock plan").click()
  await page.locator(".labHeading").getByText("Post 1").click()
  await page.getByText("Select post 1").click()
  const { attempts } = await download(page)
  expect(attempts).toHaveLength(2)
  expect(attempts[0].pinOpened).toBe(true)
  expect(attempts[1].opened).toBe(true)
  expect(score(attempts[0])).toMatchObject({ plan: true, source: true })
  expect(score(attempts[1])).toMatchObject({ plan: false, source: true })
})
test("study · both timers expire and move forward", async ({ page }) => {
  await page.clock.install()
  await prepare(page)
  await page.clock.fastForward(61000)
  await expect(page.getByText(/Which teacher post/)).toBeVisible()
  await page.clock.fastForward(28000)
  await expect(page.getByText(/Which teacher post/)).toBeVisible()
  await page.clock.fastForward(3000)
  await expect(page.getByText("Start task Y")).toBeVisible()
})
test("maintenance · six independent steps, deliberate rework and restored citations", async ({
  page,
}) => {
  await page.goto("/study/maintain")
  await page.waitForLoadState("networkidle")
  await page.getByRole("checkbox").check()
  await page.getByText("Begin exercise").click()
  for (const task of ["U", "V"] as const)
    for (let n = 0; n < 3; n++) {
      await page.getByText(/Send in simulation/).click()
      if (task === "V") {
        await page.getByText("Preview from original").click()
        await page.getByText("Confirm update").click()
        await page.getByLabel("Manual fallback used").check()
      }
      if (task === "U" && n === 1) {
        await page.getByText("Declare complete").click()
        await expect(page.locator(".notice")).toContainText("still running")
      }
      await page.getByLabel("Shared pin").fill(pinText(maintenance(task, n).after))
      await page.getByText("Update pin", { exact: true }).click()
      await page.getByLabel(/I reviewed/).check()
      await page.getByText("Declare complete").click()
    }
  const data = await download(page)
  expect(data.rows).toHaveLength(6)
  expect(data.cost.totals[0]).toMatchObject({ correct: 3, first: 2 })
  expect(data.cost.totals[1]).toMatchObject({ correct: 3, first: 3 })
})
