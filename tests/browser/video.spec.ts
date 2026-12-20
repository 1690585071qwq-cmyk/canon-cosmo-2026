import { test, expect } from "@playwright/test"
test("anonymous video and chapter controls are playable, end card leads into the challenge", async ({
  page,
}) => {
  await page.goto("/demo")
  const video = page.locator("video")
  await expect.poll(() => video.evaluate((v) => (v as HTMLVideoElement).duration)).toBe(160)
  await video.evaluate((v) => {
    ;(v as HTMLVideoElement).textTracks[0].mode = "hidden"
  })
  await expect
    .poll(() => video.evaluate((v) => (v as HTMLVideoElement).textTracks[0].cues?.length))
    .toBe(32)
  await page.getByRole("button", { name: /Check a forward in Discord/ }).click()
  await expect.poll(() => video.evaluate((v) => (v as HTMLVideoElement).currentTime)).toBeGreaterThan(28)
  await page.getByRole("button", { name: /Restore the original time/ }).click()
  await expect.poll(() => video.evaluate((v) => (v as HTMLVideoElement).currentTime)).toBeGreaterThan(56)
  await page.getByRole("button", { name: /Try a new time/ }).click()
  await expect
    .poll(() => video.evaluate((v) => (v as HTMLVideoElement).currentTime))
    .toBeGreaterThan(142)
  await video.evaluate((v) => {
    ;(v as HTMLVideoElement).pause()
  })
  await page.getByRole("link", { name: "Try the sandbox" }).click()
  await page.waitForLoadState("networkidle")
  await page.getByRole("button", { name: "Section B 16:00", exact: true }).click()
  await expect(page.getByTestId("source-time")).toContainText("16:00")
})
