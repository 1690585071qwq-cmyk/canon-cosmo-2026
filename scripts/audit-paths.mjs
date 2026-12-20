// Structural UI audit only. Runs in a disconnected browser against the offline build.
// Uses independent answers from docs/protocol.md. Exports no participant records or times.
import { chromium, expect } from "@playwright/test"
import { existsSync } from "node:fs"
import assert from "node:assert/strict"
import { pathToFileURL } from "node:url"
import path from "node:path"
const url = pathToFileURL(path.resolve("out/offline/Canon.html")).href
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
const browser = await chromium.launch({ channel: existsSync(edge) ? "msedge" : undefined })
const requests = []
const output = {
  scope:
    "Scripted offline interface paths with known answers. No participants, elapsed times, mistakes by people or estimates of human effort.",
  students: [],
  staff: [],
}
async function open(view) {
  const p = await browser.newPage({ offline: true, viewport: { width: 1280, height: 900 } })
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url())
  })
  p.setDefaultTimeout(4500)
  await p.addInitScript(() => {
    // Keep the test off the system clipboard.
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          window.copied = text
        },
      },
    })
  })
  await p.goto(url + "#" + view)
  return p
}
const button = (p, name) => p.getByRole("button", { name, exact: true })
const tasks = [
  ["X", "B", "15:00", "Room 305", "student ID", 3],
  ["Y", "A", "09:00", "Lab 3", "lab notebook", 1],
]
async function inspectReader(group) {
  const p = await open("study")
  await p.getByLabel("Anonymous code").fill("UITEST")
  await p.getByLabel("Assigned sequence").selectOption(group)
  await p.getByRole("checkbox").check()
  await button(p, "Start practice").click()
  await button(p, "Lock plan").click()
  await p.locator(".labHeading").getByText("Post 3").click()
  await button(p, "Select post 3").click()
  for (const [id, section, time, room, materials, source] of tasks) {
    await button(p, "Start task " + id).click()
    const canon = (group === "C") === (id === "X")
    const route = []
    const press = async (name) => {
      await button(p, name).click()
      route.push(name)
    }
    if (canon) {
      await press("Check repost")
      await press(section)
    } else await press("Accurate pin")
    const info = p.locator(".pinStudy")
    for (const [name, answer] of [
      ["Time", time],
      ["Room", room],
      ["Materials", materials],
    ]) {
      await expect(info).toContainText(answer)
      await p.getByLabel(name, { exact: true }).fill(answer)
    }
    const sourceButton = (
      canon ? info.locator(".studyRow").filter({ hasText: "Time" }) : info
    ).getByText("Post " + source, { exact: true })
    if (canon) {
      await expect(info.locator(".studyRow").filter({ hasText: "Time" })).toContainText("Post " + source)
    } else await expect(info.locator("button")).toHaveCount(3)
    await button(p, "Lock plan").click()
    await expect(p.getByLabel("Time", { exact: true })).toHaveCount(0)
    await sourceButton.click()
    route.push("Post " + source)
    await expect(p.locator(".selectedPost")).toContainText(time)
    await button(p, "Select post " + source).click()
    output.students.push({ task: id, method: canon ? "canon" : "pin", route, sourceLinkedOnTime: canon })
  }
  await expect(p.getByText(/Correct plan · Correct source/)).toHaveCount(2)
  await p.close()
}
// Each string includes six value/reference pairs, independent of the app’s pin renderer.
const pins = {
  U: [
    "A · 10:00 (#0) · East 201 (#0) · campus card (#0)\nB · 10:00 (#0) · East 201 (#0) · campus card (#0)",
    "A · 10:00 (#0) · East 302 (#1) · campus card (#0)\nB · 10:00 (#0) · East 302 (#1) · campus card (#0)",
    "A · 10:00 (#0) · East 302 (#1) · campus card (#0)\nB · 11:00 (#2) · East 302 (#1) · campus card (#0)",
    "A · 10:00 (#0) · East 302 (#1) · campus card (#0)\nB · 10:00 (#3) · East 302 (#1) · campus card (#0)",
  ],
  V: [
    "A · 14:00 (#0) · West 101 (#0) · notebook (#0)\nB · 14:00 (#0) · West 101 (#0) · notebook (#0)",
    "A · 14:00 (#0) · West 203 (#1) · notebook (#0)\nB · 14:00 (#0) · West 203 (#1) · notebook (#0)",
    "A · 15:00 (#2) · West 203 (#1) · notebook (#0)\nB · 14:00 (#0) · West 203 (#1) · notebook (#0)",
    "A · 14:00 (#3) · West 203 (#1) · notebook (#0)\nB · 14:00 (#0) · West 203 (#1) · notebook (#0)",
  ],
}
const pairs = (pin) => [...pin.matchAll(/([^·\n]+?) \(#(\d+)\)/g)].map((m) => [m[1].trim(), m[2]])
async function inspectEditor(first) {
  const p = await open("maintain")
  await p.getByLabel("First method for U").selectOption(first)
  await p.getByRole("checkbox").check()
  await button(p, "Begin exercise").click()
  for (const task of ["U", "V"]) {
    const canon = (first === "canon") === (task === "U")
    const row = { task, method: canon ? "canon" : "pin", steps: [] }
    for (let i = 1; i <= 3; i++) {
      const field = p.getByLabel("Shared pin")
      const before = pins[task][i - 1],
        after = pins[task][i]
      await expect(field).toHaveValue(before)
      const slots = pairs(before),
        next = pairs(after)
      assert.equal(slots.length, 6)
      assert.equal(next.length, 6)
      const count = (k) => next.filter((v, j) => slots[j][k] !== v[k]).length
      const changed = count(0),
        refs = count(1),
        extra = []
      assert.equal(changed, i === 1 ? 2 : 1)
      assert.equal(changed, refs)
      await p.getByText(/Send in simulation/).click()
      let copy = after
      if (canon) {
        for (const name of ["Preview from original", "Confirm update", "Copy summary"]) {
          await button(p, name).click()
          extra.push(name)
          if (name === "Preview from original") await expect(p.locator(".entry")).toHaveCount(changed)
        }
        await expect(button(p, "Copied · paste into pin")).toBeVisible()
        copy = await p.evaluate(() => window.copied)
        assert.equal(copy, after)
        await expect(field).toHaveValue(before)
      } else await expect(button(p, "Preview from original")).toHaveCount(0)
      // Single fill models the resulting pin, not the number of keystrokes needed to edit one.
      await field.fill(copy)
      await button(p, "Update pin").click()
      await expect(p.locator(".maint").last().locator("pre")).toHaveText(after)
      await p.getByLabel(/I reviewed/).check()
      await button(p, "Declare complete").click()
      row.steps.push({
        valueChanges: changed,
        referenceChanges: refs,
        extraButtons: extra,
        summaryMatched: canon ? true : null,
      })
    }
    output.staff.push(row)
  }
  await expect(p.getByRole("heading", { name: "Six attempts recorded" })).toBeVisible()
  await expect(p.getByText(/3\/3 correct at first declaration/)).toHaveCount(2)
  await p.close()
}
try {
  for (const group of ["P", "C"]) await inspectReader(group)
  for (const first of ["pin", "canon"]) await inspectEditor(first)
  assert.deepEqual(requests, [])
  console.log(JSON.stringify(output, null, 2))
} finally {
  await browser.close()
}
