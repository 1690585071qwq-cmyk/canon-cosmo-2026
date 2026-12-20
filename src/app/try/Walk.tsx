"use client"

import { useLayoutEffect, useRef, useState, type FormEvent } from "react"
import {
  ArrowRight,
  Check,
  ClipboardCopy,
  FileClock,
  ListChecks,
  Pin,
  ShieldCheck,
  X,
} from "lucide-react"
import { Brand, History, Modal, Pin as Summary } from "../../web/Pieces"
import PinReview from "../../web/PinReview"
import { begin, firstUse, receipt, type Start, type Used } from "./session"
import "../../web/compare.css"
import "./walk.css"

function Intro({ start }: { start: () => void }) {
  const [yes, set] = useState(false)
  return (
    <section className="wCard wIntro">
      <div className="wMark">
        <Pin aria-hidden="true" /> 模拟课程 · 约 3–5 分钟
      </div>
      <h1>一条班群置顶</h1>
      <p className="wLead">你正准备把一条课程通知转给同学。请自己核对，再决定怎么发。</p>
      <ul>
        <li>题目是虚构的。通知和核对工具为英文，可用中文作答。不会真的发送消息。</li>
        <li>不用登录，不限时。请独立完成，没把握也可以照实写。请勿输入个人信息。</li>
        <li>答案、用时和使用过的功能只留在本页。最后由你决定是否复制回执、私发给邀请人。可随时退出。</li>
      </ul>
      <label className="wCheck">
        <input type="checkbox" checked={yes} onChange={(e) => set(e.target.checked)} />
        <span>我未参与开发，没看过演示或答案，自愿试用。</span>
      </label>
      <button type="button" className="btn primary" disabled={!yes} onClick={start}>
        开始核对 <ArrowRight aria-hidden="true" />
      </button>
      <p className="wFine">
        想退出时可清空本页。私发前请和邀请人约定删除日期，之后可凭回执码联系对方撤回。
      </p>
    </section>
  )
}

function Answer({ finish }: { finish: (e: FormEvent<HTMLFormElement>) => void }) {
  return (
    <form className="wCard wForm" autoComplete="off" onSubmit={finish}>
      <h2>你会原样转发吗？</h2>
      <fieldset>
        <legend className="sr">是否原样转发</legend>
        {["原样转发", "改后再发", "暂不确定"].map((x) => (
          <label key={x}>
            <input required type="radio" name="choice" value={x} />
            <span>{x}</span>
          </label>
        ))}
      </fieldset>
      <p>写下你认为两班的开考时间和各自依据的通知。没找到的可以留空。</p>
      {["A", "B"].map((x) => (
        <div className="wPair" key={x}>
          <label>
            {x} 班时间
            <input maxLength={18} name={"time" + x} placeholder="几点开考" />
          </label>
          <label>
            {x} 班依据
            <input maxLength={58} name={"ref" + x} placeholder="通知编号或原文" />
          </label>
        </div>
      ))}
      <label>
        为什么？如果要改，你会改哪里？
        <textarea
          maxLength={240}
          rows={3}
          name="why"
          placeholder="请用自己的话说明。不确定也可以写下来。"
        />
      </label>
      <label>
        哪一步最让你犹豫？（可选）
        <input maxLength={100} name="friction" placeholder="请不要填写个人信息" />
      </label>
      <fieldset className="wHelp">
        <legend>除了页面里的工具，有其他人或 AI 提示吗？</legend>
        {["没有", "有"].map((x) => (
          <label key={x}>
            <input required type="radio" name="help" value={x} />
            <span>{x}</span>
          </label>
        ))}
      </fieldset>
      <label className="wCheck">
        <input type="checkbox" name="aggregate" value="yes" />
        <span>若我发送回执，同意将结果计入公开的匿名统计，不引用原话。（可选）</span>
      </label>
      <div>
        <button type="submit" className="btn primary">
          完成并预览回执 <ArrowRight aria-hidden="true" />
        </button>
        <p className="wFine">完成后锁定作答。页面不会自动发送或保存结果。</p>
      </div>
    </form>
  )
}

function Finish({ text, exit }: { text: string; exit: () => void }) {
  const box = useRef<HTMLTextAreaElement>(null)
  const [result, set] = useState("")
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      set("已复制。请回到私聊，粘贴给邀请人。")
    } catch {
      box.current?.focus()
      box.current?.select()
      set("浏览器限制了复制，请长按上面的回执，全选并复制。")
    }
  }
  return (
    <section className="wCard wIntro">
      <div className="wMark">
        <ShieldCheck aria-hidden="true" /> 仅本页可见
      </div>
      <h1>核对完成</h1>
      <p>谢谢你。回执还没有发出。愿意分享的话，请先检查内容，确认没有个人信息，再复制给邀请人。</p>
      <label>
        回执全文
        <textarea ref={box} className="wResult" readOnly rows={12} value={text} />
      </label>
      <button className="btn primary" onClick={copy}>
        {result.startsWith("已") ? <Check aria-hidden="true" /> : <ClipboardCopy aria-hidden="true" />}{" "}
        复制回执
      </button>
      <p className="wFine" role="status">
        {result || "不想分享可以直接清空。私发后如需撤回，请把首行回执码发给邀请人。"}
      </p>
      <button type="button" className="link" onClick={exit}>
        清空本页并退出
      </button>
    </section>
  )
}

type Dialog = Exclude<Used, "trail"> | "exit"
export default function Walk() {
  const [{ pin, state }] = useState(firstUse)
  const [start, setStart] = useState<Start>()
  const [result, showResult] = useState("")
  const [dialog, show] = useState<Dialog>()
  const [ended, end] = useState(false)
  const used = useRef(new Set<Used>())
  const main = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (start || ended) {
      window.scrollTo(0, 0)
      main.current?.focus({ preventScroll: true })
    }
  }, [start, result, ended])
  function open(key: Dialog) {
    if (key !== "exit") used.current.add(key)
    show(key)
  }
  function finish(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (start)
      showResult(
        receipt(start, new FormData(e.currentTarget), Array.from(used.current), performance.now()),
      )
  }
  function clear() {
    show(undefined)
    used.current.clear()
    setStart(undefined)
    showResult("")
    end(true)
  }
  const close = () => show(undefined)
  return (
    <div lang="zh-CN" className="wWalk">
      <header>
        <Brand />
        {start ? (
          <button type="button" className="quiet" onClick={() => open("exit")}>
            <X aria-hidden="true" />
            退出
          </button>
        ) : (
          <span>独立试用</span>
        )}
      </header>
      <main ref={main} tabIndex={-1}>
        {ended ? (
          <section className="wCard wIntro">
            <h1>本页已清空</h1>
            <p>可以关闭页面了。已复制到剪贴板或私发的内容不会被清除。</p>
          </section>
        ) : !start ? (
          <Intro start={() => setStart(begin())} />
        ) : result ? (
          <Finish text={result} exit={() => open("exit")} />
        ) : (
          <div className="wGrid">
            <section className="wCard wPrompt">
              <div className="wMark">
                <Pin aria-hidden="true" /> CS101 · 模拟班群
              </div>
              <h1>待转发的置顶</h1>
              <p>你负责向两个班转发下面的消息。请根据你查到的信息，决定怎么发。</p>
              <pre lang="en" className="wPin">
                {pin}
              </pre>
              <div className="wButtons">
                <button type="button" className="btn" onClick={() => open("history")}>
                  <FileClock aria-hidden="true" />
                  通知记录
                </button>
                <button type="button" className="btn" onClick={() => open("audit")}>
                  <ListChecks aria-hidden="true" />
                  核对置顶
                </button>
              </div>
            </section>
            <Answer finish={finish} />
          </div>
        )}
      </main>
      {dialog === "exit" && (
        <Modal title="清空本页并退出？" small close={close}>
          <p>将清除本次作答。已复制或私发的内容不受影响。</p>
          <footer>
            <button className="btn" onClick={close}>
              返回
            </button>
            <button className="btn primary" onClick={clear}>
              确认清空
            </button>
          </footer>
        </Modal>
      )}
      {dialog && dialog !== "exit" && (
        <div lang="en">
          {dialog === "history" && <History state={state} close={close} />}
          {dialog === "audit" && (
            <PinReview
              state={state}
              close={close}
              current={() => open("summary")}
              traced={() => used.current.add("trail")}
            />
          )}
          {dialog === "summary" && (
            <Summary state={state} success={false} close={close} audit={() => open("audit")} />
          )}
        </div>
      )}
    </div>
  )
}
