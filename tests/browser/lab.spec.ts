import { test, expect } from "@playwright/test"
import AxeBuilder from "@axe-core/playwright"
import { readFile } from "node:fs/promises"
import { receipts } from "../../src/demo/lab"

test("Discord test · eight redacted steps, role labels and a complete receipt download", async ({
  page,
}) => {
  await page.goto("/")
  await page.getByRole("link", { name: "Discord test", exact: true }).click()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("One repost, six decisions")
  await page.waitForLoadState("networkidle")
  for (const [i, code] of ["5.1", "5.7", "5.9", "5.10", "5.16", "5.19", "6.1", "7.1"].entries()) {
    expect(
      await page
        .locator(".labStory img")
        .evaluate((img: HTMLImageElement) => img.decode().then(() => img.naturalWidth)),
    ).toBe(620)
    await expect(page.locator(".labStory .labActions")).toContainText("Receipt " + code)
    await expect(page.locator(".receiptHeading")).toContainText(
      receipts.find((r) => r.code === code)!.role,
    )
    const btn = page.getByRole("button", { name: i === 7 ? "Restart" : "Next", exact: true })
    await btn.focus()
    await page.keyboard.press("Enter")
  }
  await expect(page.locator(".receiptHeading")).toContainText("Same post")
  await page.getByRole("button", { name: /Spot a new source/ }).click()
  await expect(page.locator(".labActions").first()).toContainText("Receipt 6.1")
  await page.locator(".labData summary").click()
  await page.locator(".labFilter select").selectOption({ label: "Delayed checks" })
  await expect(page.locator(".labTable tbody tr")).toHaveCount(2)
  await expect(page.locator(".labTable")).toContainText("5.402 s")
  await page.locator(".labFilter select").selectOption({ label: "Saved decisions" })
  await expect(page.locator(".labTable tbody tr")).toHaveCount(6)
  const output = page.waitForEvent("download")
  await page.getByRole("button", { name: "All receipts" }).click()
  const data = await readFile(await (await output).path(), "utf8")
  expect(JSON.parse(data)).toEqual(receipts)
  expect(data).not.toMatch(/\d{15}|https?:|token|author_id|guild_id|@/i)
})

test("Discord test · the silent section switch plays and supports seeking after the ruling", async ({
  page,
}) => {
  await page.goto("/lab")
  const clip = page.locator(".labClip video")
  await expect(clip).toHaveAccessibleDescription(/A links to the teacher.+B links to the course lead/)
  await expect.poll(() => clip.evaluate((v: HTMLVideoElement) => v.duration)).toBeCloseTo(9.42, 1)
  await clip.evaluate(async (v: HTMLVideoElement) => {
    if (!v.muted || v.autoplay || !v.controls) throw Error("The viewer must control playback")
    v.currentTime = 7.8
    await v.play()
  })
  await expect.poll(() => clip.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(8)
  await clip.evaluate((v: HTMLVideoElement) => v.pause())
})

test("Discord test · narrow screens, switch by keyboard, no missing images or inaccessible controls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto("/lab")
  await page.waitForLoadState("networkidle")
  await page.locator(".labData summary").click()
  const picker = page.getByLabel("Discord step")
  await picker.focus()
  await page.keyboard.press("End")
  await expect(page.locator(".receiptHeading")).toContainText("Six answers and six sources agree")
  const plain = page.getByRole("button", { name: "Text view" })
  await plain.click()
  await expect(page.locator("figcaption")).toContainText("All six references match too.")
  await picker.selectOption("4")
  await expect(page.locator("figcaption")).toContainText("This field is unresolved")
  await expect(plain).toHaveAttribute("aria-pressed", "true")
  for (const width of [320, 390, 740, 861, 1280]) {
    await page.setViewportSize({ width, height: 860 })
    const bad = await page.evaluate(() =>
      [
        document.documentElement,
        ...document.querySelectorAll(
          ".labPage,.labStory,.labSteps,.labWalk,.labClip,.labData,.labFilter,.labStats,.labStory figure",
        ),
      ]
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => el.className || el.tagName),
    )
    expect(bad, String(width)).toEqual([])
  }
  const report = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze()
  expect(report.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
})
