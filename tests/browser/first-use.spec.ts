import { test, expect, type Page } from "@playwright/test"
import AxeBuilder from "@axe-core/playwright"

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true })
const widthOK = async (p: Page) =>
  expect(
    await p.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll("dialog[open]")].every((d) => d.scrollWidth <= d.clientWidth + 1),
    ),
  ).toBe(true)

async function open(p: Page) {
  await p.goto("/try")
  await p.waitForLoadState("networkidle")
  await expect(p.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/)
  await expect(button(p, "开始核对")).toBeDisabled()
  await expect(p.locator("main")).not.toContainText(/D6|D1|14:00|M6/)
  await p.getByRole("checkbox").check()
  await button(p, "开始核对").click()
  await expect(p.locator(".wPin")).toContainText("Canon snapshot #2")
  await expect(p.locator("main")).not.toContainText(/M6|D6|16:00/)
  await widthOK(p)
}
test("first use · a phone user can inspect the real pin, review a receipt and erase without submitting data", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 375, height: 780 })
  await p.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (t: string) => {
          ;(window as any).testReceipt = t
        },
      },
    }),
  )
  await open(p)
  const outbound: string[] = []
  p.on("request", (r) => outbound.push(r.method() + " " + r.url()))
  await p.context().setOffline(true)
  await button(p, "通知记录").click()
  await expect(p.getByRole("dialog")).toContainText("M6")
  await widthOK(p)
  await button(p, "Close").click()
  await button(p, "核对置顶").click()
  const dialog = p.getByRole("dialog")
  await expect(dialog).toContainText("6 / 6")
  await expect(dialog).toContainText("1 source has changed")
  await dialog.getByRole("button", { name: /Trace this change/ }).click()
  await expect(dialog).toContainText("M1")
  await expect(dialog).toContainText("M6")
  await widthOK(p)
  await button(p, "Current summary").click()
  await expect(dialog).toContainText("14:00 (D6)")
  await button(p, "Done").click()
  await p.getByLabel("改后再发").check()
  for (const s of ["A", "B"]) {
    await p.getByLabel(s + " 班时间").fill("14:00")
    await p.getByLabel(s + " 班依据").fill(s === "A" ? "M1" : "D6")
  }
  await p.locator("[name=why]").fill("更换 B 的引用\n其他不改")
  await p.getByLabel("没有", { exact: true }).check()
  await button(p, "完成并预览回执").click()
  const text = await p.getByLabel("回执全文").inputValue()
  expect(text.split("\n")).toHaveLength(10)
  expect(text).toMatch(/^Canon W1 · [0-9A-F]{8}/)
  expect(text).toContain("操作：通知记录、核对置顶、展开变动、当前摘要")
  expect(text).toContain("B 班：14:00 ｜ D6")
  expect(text).toContain("仅供内部改进")
  expect(await p.evaluate(() => (window as any).testReceipt)).toBeUndefined()
  await button(p, "复制回执").click()
  await expect(p.getByRole("status")).toContainText("已复制")
  expect(await p.evaluate(() => (window as any).testReceipt)).toBe(text)
  await widthOK(p)
  await button(p, "清空本页并退出").click()
  await button(p, "确认清空").click()
  await expect(p.getByRole("main")).toContainText("本页已清空")
  await expect(p.locator("input,textarea")).toHaveCount(0)
  expect(
    await p.evaluate(() => [localStorage.length, sessionStorage.length, location.search, location.hash]),
  ).toEqual([0, 0, "", ""])
  expect(outbound).toEqual([])
})
test("first use · narrow screens, uncertain answers, optional aggregate permission, manual copy", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 700 })
  await p.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }))
  await open(p)
  await p.getByLabel("暂不确定").check()
  await p.getByLabel("有", { exact: true }).check()
  await p.getByRole("checkbox").check()
  await button(p, "完成并预览回执").click()
  const receipt = p.getByLabel("回执全文")
  await expect(receipt).toHaveValue(/A 班：未填 ｜ 未填/)
  await expect(receipt).toHaveValue(/外部帮助：有/)
  await expect(receipt).toHaveValue(/操作：未打开工具/)
  await expect(receipt).toHaveValue(/可匿名汇总，勿引用原话/)
  await button(p, "复制回执").click()
  await expect(p.getByRole("status")).toContainText("长按")
  expect(
    await receipt.evaluate(
      (el: HTMLTextAreaElement) => el.selectionEnd - el.selectionStart === el.value.length,
    ),
  ).toBe(true)
  await widthOK(p)
})
test("first use · keyboard, accessibility and withdrawal before finishing", async ({ page: p }) => {
  const audit = async () => {
    const a = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze()
    expect(a.violations.map((x) => [x.id, x.nodes.map((n) => n.target)])).toEqual([])
  }
  await p.goto("/try")
  await p.waitForLoadState("networkidle")
  await audit()
  await p.getByRole("checkbox").press("Space")
  await button(p, "开始核对").press("Enter")
  await expect(p.getByRole("main")).toBeFocused()
  await audit()
  await p.getByLabel("B 班时间").fill("12:34")
  await button(p, "退出").click()
  await p.keyboard.press("Escape")
  await expect(p.getByLabel("B 班时间")).toHaveValue("12:34")
  await button(p, "退出").click()
  await button(p, "确认清空").click()
  await expect(p.locator("input")).toHaveCount(0)
  await p.reload()
  await expect(button(p, "开始核对")).toBeDisabled()
})
