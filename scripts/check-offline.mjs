import { chromium, expect } from "@playwright/test"
import { pathToFileURL } from "node:url"
import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import path from "node:path"

const dir = path.resolve(process.argv[2] || "out/offline")
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
const browser = await chromium.launch({ channel: existsSync(edge) ? "msedge" : undefined })
try {
  for (const width of [390, 1440]) {
    const ctx = await browser.newContext({ offline: true, viewport: { width, height: 940 } })
    const p = await ctx.newPage()
    p.setDefaultTimeout(6000)
    const issues = []
    p.on("pageerror", (e) => issues.push(e.message))
    p.on("console", (m) => {
      if (m.type() === "error") issues.push(m.text().slice(0, 160))
    })
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) issues.push(r.url())
    })
    const button = (name) => p.getByRole("button", { name, exact: true }).click()
    const link = (name) => p.getByRole("link", { name, exact: true }).click()
    const checkTime = (t) => expect(p.getByTestId("source-time")).toContainText(t)
    const confirm = async () => {
      for (const n of ["Preview update", "Confirm update", "Done"]) await button(n)
    }
    async function layout(title) {
      await expect(p.getByRole("heading", { name: title, exact: true })).toBeVisible()
      await p.evaluate(() => document.fonts.ready.then(() => true))
      assert.ok(
        await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
        title + " overflow",
      )
    }
    await p.goto(pathToFileURL(path.join(dir, "Canon.html")).href)
    await layout("CS101 midterm")
    await button("Section B 16:00")
    await checkTime("16:00")
    await button("Teacher tools")
    await p.getByLabel("Time value").fill("18:35")
    await confirm()
    await button("Repost original")
    await checkTime("18:35")
    await button("Section A 14:00")
    await checkTime("14:00")
    await button("Teacher tools")
    await button("Restore 14:00 for B")
    await confirm()
    await expect(p.locator(".notice")).toContainText("Reconfirmed later")
    await p.getByTestId("source-time").click()
    await expect(p.locator(".evidence")).toContainText("This replaces my 18:35 update.")
    await p.keyboard.press("Escape")
    await button("Section A 14:00")
    await checkTime("14:00")
    await p.getByTestId("source-time").click()
    await expect(p.locator(".evidence")).toContainText("M1")
    await p.keyboard.press("Escape")
    await button("Compare sections")
    await expect(p.getByTestId("trail-B").locator(".proofPath button")).toHaveText([
      "14:00",
      "16:00",
      "18:35",
      "14:00",
    ])
    await p.getByTestId("path-B-1").click()
    await expect(p.getByTestId("trail-B")).toContainText("superseded")
    await p.getByRole("dialog").getByRole("button", { name: "Check a saved pin" }).click()
    await expect(p.locator(".auditCount")).toContainText("6 / 6")
    await expect(p.locator(".auditDiff")).toContainText("New source")
    await button("Done")
    await p.getByRole("button", { name: /Quick guide/ }).click()
    await button("Start guided round")
    await button("Show Section B")
    await button("Open B204")
    await button("Continue round")
    await button("Check the rumor")
    await checkTime("16:00")
    await button("Exit round")
    await checkTime("14:00")
    await link("Run checks")
    await layout("Test the evidence")
    await button("Deliver D3")
    await expect(p.locator(".runStatus")).toContainText("All six fields")
    await button("Run again")
    await expect(p.locator(".runSummary")).toContainText("Run 2 · 66 of 66")
    await link("Discord test")
    await layout("One repost, six decisions")
    for (let i = 0; i < 8; i++) {
      if (i > 0) await button("Next")
      await p.waitForFunction(() => document.querySelector(".labStory img")?.naturalWidth === 620)
    }
    await expect(p.locator(".receiptHeading")).toContainText("Six answers and six sources agree")
    await p.waitForFunction(() => document.querySelector(".labClip video")?.duration > 9)
    await p.locator(".labClip video").evaluate(async (v) => {
      v.currentTime = 7.9
      await v.play()
    })
    await p.waitForFunction(() => document.querySelector(".labClip video")?.currentTime > 8.1)
    await link("Watch demo")
    await layout("Does this repost still apply to me?")
    await p.waitForFunction(() => document.querySelector("video")?.duration === 160)
    await p.locator("video").evaluate((v) => {
      v.muted = true
      v.textTracks[0].mode = "hidden"
    })
    await p.getByRole("button", { name: /Try a new time/ }).click()
    await p.waitForFunction(() => {
      const v = document.querySelector("video")
      return v.currentTime > 142.1 && v.textTracks[0].cues?.length === 32
    })
    await link("Try the sandbox")
    await link("Study lab")
    await layout("Check a class repost")
    await p.getByText("Facilitator resources").click()
    await link("Maintainer exercise")
    await layout("Update the pin")
    await link("Exit & discard")
    await p.getByText("Facilitator resources").click()
    await link("Review local exports")
    await layout("Review the exercise")
    await link("Study lab")
    await link("Sandbox")
    await checkTime("14:00")
    assert.deepEqual(issues, [])
    await ctx.close()
    console.log(
      width +
        " px · offline challenge, provenance, checks, 7 views, 2 videos, 32 captions, zero network requests",
    )
  }
} finally {
  await browser.close()
}
