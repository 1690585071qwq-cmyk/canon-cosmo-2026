"use client"
import { useState, useEffect, useLayoutEffect, useMemo, useRef } from "react"
import { ArrowLeft, Pin, ArrowRight, Search, Clock3, CheckCircle, Download } from "lucide-react"
import { Brand, Modal, repo } from "../../web/Pieces"
import { type Section, fields, label } from "../../core/model"
import { check } from "../../core/read"
import {
  blank,
  prompts,
  score,
  materials,
  allocate,
  type Group,
  type Task,
  type Report,
  type Attempt,
} from "../../study/tasks"
import "./study.css"

function TaskView({
  task,
  group,
  done,
  exit,
}: {
  task: Task
  group: Group
  done: (a: Attempt) => void
  exit: () => void
}) {
  const { chat, state, source } = useMemo(() => materials(task), [task])
  const t = prompts[task],
    list = useRef<HTMLDivElement>(null)
  const [attempt, set] = useState(() => blank(task, group))
  const [phase, go] = useState<"plan" | "source">("plan")
  const [tick, update] = useState(0)
  const [pin, toggle] = useState(false),
    [query, search] = useState(""),
    [focus, open] = useState<number>()
  const [canon, expand] = useState(false),
    [which, select] = useState<Section>()
  const start = useRef(0),
    locked = useRef(false)
  const limit = phase === "plan" ? 60000 : 30000
  useLayoutEffect(() => {
    if (phase === "plan" && list.current) list.current.scrollTop = list.current.scrollHeight
    start.current = performance.now()
    locked.current = false
    update(0)
    const timer = setInterval(() => update(performance.now() - start.current), 125)
    return () => clearInterval(timer)
  }, [phase])
  function submit(id: number | null, reason = "") {
    if (locked.current) return
    locked.current = true
    const elapsed = performance.now() - start.current
    const expired = elapsed >= limit,
      ms = Math.min(limit, Math.round(elapsed))
    if (phase === "plan") {
      const a = { ...attempt, planMs: ms, timeout: expired, reason }
      if (reason) {
        done(a)
        return
      }
      set(a)
      update(0)
      go("source")
    } else done({ ...attempt, chosen: expired ? null : id, sourceMs: ms, late: expired, reason })
  }
  useEffect(() => {
    if (tick >= limit && performance.now() - start.current >= limit) submit(null)
  }, [tick, limit])
  const current = chat.find((m) => m.id === focus)
  const showPost = (id: number) => (
    <button className="link studyLink" key={id} onClick={() => open(id)}>
      Post {id}
    </button>
  )
  const links = <div className="studyRow">{[1, 2, 3, 4].map(showPost)}</div>
  return (
    <div>
      <div className="labTitle">
        <div>
          <h1>{t.title}</h1>
          <p>
            {task === "Practice" ? "Practice · no score saved" : "Task " + task} · You’re in Section{" "}
            {t.section} · Local time (UTC+8)
          </p>
        </div>
        <button className="link" onClick={exit}>
          Withdraw & discard
        </button>
      </div>
      <div className="labGrid">
        <section className="panel labChat">
          <div className="labHeading">
            <h2>Class chat</h2>
            <button
              className="link"
              aria-expanded={pin}
              onClick={() => {
                toggle(!pin)
                set({ ...attempt, pinOpened: true })
              }}
            >
              <Pin />
              Accurate pin
            </button>
          </div>
          {pin && (
            <div className="pinStudy">
              <b>
                {t.day} · A {t.time} · B {t.other}
              </b>
              <p>
                Both sections · {t.to} · Bring your {t.bring}.
              </p>
              <div className="studyRow">{[1, 2, 3].map(showPost)}</div>
            </div>
          )}
          <label className="searchBar">
            <Search />
            <input
              aria-label="Search chat"
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder="Search chat"
            />
          </label>
          <div className="chatLog" ref={list}>
            {chat
              .filter((m) => m.text.toLowerCase().includes(query.toLowerCase()))
              .map((m, i) => (
                <div key={i} className={m.id ? "important" : ""}>
                  <small>{m.who}</small>
                  <p>{m.text}</p>
                  {m.id > 0 && showPost(m.id)}
                </div>
              ))}
          </div>
          <div className="labHeading">
            {links}
            {attempt.method === "canon" && (
              <button
                className="btn primary"
                onClick={() => {
                  expand(!canon)
                  set({ ...attempt, opened: true })
                }}
              >
                Check repost
              </button>
            )}
          </div>
          {canon && (
            <div className="pinStudy">
              <div className="studyRow">
                Your section{" "}
                {(["A", "B"] as const).map((s) => (
                  <button
                    key={s}
                    aria-pressed={s === which}
                    className={"btn " + (s === which ? "primary" : "")}
                    onClick={() => select(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
              {which &&
                check(state, source, which).map((r) => (
                  <div className="studyRow" key={r.field}>
                    <b>{label[r.field]}</b>
                    {r.status === "changed" && (
                      <>
                        <del>{r.claim}</del>
                        <ArrowRight />
                      </>
                    )}
                    {r.current?.entry.value} {showPost(Number(r.current?.record.source.id))}
                  </div>
                ))}
            </div>
          )}
        </section>
        <section className="panel labAnswer">
          <div className="labHeading">
            <span className="tag">Step {phase === "plan" ? 1 : 2} of 2</span>
            <b role="timer">
              <Clock3 /> {Math.max(0, Math.ceil((limit - tick) / 1000))} s
            </b>
          </div>
          {phase === "plan" ? (
            <>
              <h2>What’s your plan for Section {t.section}?</h2>
              <p className="sub">Give all three answers. Submitting locks your plan.</p>
              {fields.map((f) => (
                <label key={f}>
                  {label[f]}
                  <input
                    maxLength={80}
                    autoComplete="off"
                    value={attempt.answers[f]}
                    onChange={(e) => {
                      if (performance.now() - start.current < limit)
                        set({ ...attempt, answers: { ...attempt.answers, [f]: e.target.value } })
                    }}
                    placeholder={
                      f === "time"
                        ? "24-hour HH:mm"
                        : f === "room"
                          ? "Which room?"
                          : "What will you bring?"
                    }
                  />
                </label>
              ))}
              <button className="btn primary" onClick={() => submit(null)}>
                Lock plan
                <ArrowRight />
              </button>
            </>
          ) : (
            <>
              <h2>Which teacher post confirms your start time?</h2>
              <p>
                Open the exact post for Section {t.section} and select it. Your earlier answers are
                locked.
              </p>
            </>
          )}
          {current && (
            <div className="selectedPost">
              <small>
                Post {current.id} · {current.who}
              </small>
              <p>{current.text}</p>
              {phase === "source" && (
                <button className="btn primary" onClick={() => submit(current.id)}>
                  Select post {current.id}
                </button>
              )}
            </div>
          )}
          <details>
            <summary>Technical problem?</summary>
            <button className="link" onClick={() => submit(null, "Interface interrupted")}>
              Record interruption and continue
            </button>
          </details>
        </section>
      </div>
    </div>
  )
}

export default function Study() {
  const [group, choose] = useState<Group>("P"),
    [code, identify] = useState(""),
    [consent, allow] = useState(false)
  const [phase, set] = useState<"intro" | Task | "break" | "done">("intro")
  const [rows, save] = useState<Attempt[]>([]),
    [confirm, ask] = useState(false)
  const [difficulty, feedback] = useState(""),
    [plan, makePlan] = useState<Group[]>([])
  function finish(a: Attempt) {
    if (a.task !== "Practice") save((r) => [...r, a])
    set(a.task === "Practice" ? "break" : a.task === "X" ? "break" : "done")
  }
  function download() {
    const r: Report = { version: "lab-1", code, group, attempts: rows, difficulty }
    const url = URL.createObjectURL(new Blob([JSON.stringify(r, null, 2)], { type: "application/json" }))
    const a = document.createElement("a")
    a.href = url
    a.download = "anon-" + code + ".json"
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <main className="wrap study">
      <div className="labNav">
        <Brand />
        <span className="tag">Study lab · Synthetic</span>
        {(phase === "intro" || phase === "done") && (
          <a className="link" href="/">
            <ArrowLeft />
            Sandbox
          </a>
        )}
      </div>
      {phase === "intro" ? (
        <div className="studyIntro panel">
          <h1>Check a class repost</h1>
          <p>
            Try a practice example and two short tasks. Each uses an accurate pin. One task also offers
            Canon. You may use any of the available tools.
          </p>
          <p className="sub">
            Participation is voluntary. Your answers, timing and tool use stay in this tab. A facilitator
            can save an anonymous file at the end. Use a random code, never your name or student number.
            You can stop and discard your data. Ask the facilitator for the deletion date and how to
            withdraw after export.
          </p>
          <div className="formGrid">
            <label>
              Anonymous code
              <input
                maxLength={8}
                autoComplete="off"
                value={code}
                placeholder="e.g. K7R2"
                onChange={(e) => identify(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
              />
            </label>
            <label>
              Assigned sequence
              <select value={group} onChange={(e) => choose(e.target.value as Group)}>
                <option>P</option>
                <option>C</option>
              </select>
            </label>
          </div>
          <label className="agree">
            <input type="checkbox" checked={consent} onChange={(e) => allow(e.target.checked)} />I
            understand and agree to the anonymous exercise.
          </label>
          <button
            className="btn primary"
            disabled={!consent || code.length < 3}
            onClick={() => set("Practice")}
          >
            Start practice
            <ArrowRight />
          </button>
          <details>
            <summary>Facilitator resources</summary>
            <p className="sub">
              Generate the allocation once before recruitment. Keep the order in your private log. For
              fewer participants use the offline allocation command with your intended sample size.
            </p>
            <div className="studyRow">
              {[6, 7, 8].map((n) => (
                <button className="btn" key={n} onClick={() => makePlan(allocate(n))}>
                  {n} people
                </button>
              ))}
            </div>
            <p>{plan.join(" · ")}</p>
            <a className="link" href={repo + "/blob/main/docs/protocol.md"}>
              Study protocol
            </a>
            <a className="link" href="/study/maintain">
              Maintainer exercise
            </a>
            <a className="link" href="/study/review">
              Review local exports
            </a>
          </details>
        </div>
      ) : phase === "break" ? (
        <div className="studyIntro panel">
          <h1>{rows.length ? "Plan locked" : "Practice complete"}</h1>
          <p>
            Next is task {rows.length ? "Y" : "X"}. The 60-second timer starts when the materials appear.
            Keep this tab open.
          </p>
          <button className="btn primary" onClick={() => set(rows.length ? "Y" : "X")}>
            Start task {rows.length ? "Y" : "X"}
          </button>
          <button className="link" onClick={() => ask(true)}>
            Withdraw & discard
          </button>
        </div>
      ) : phase === "done" ? (
        <div className="studyIntro panel">
          <CheckCircle />
          <h1>Both tasks complete</h1>
          {rows.map((r) => {
            const t = prompts[r.task]
            return (
              <div key={r.task}>
                <b>
                  {t.title} · Section {t.section}
                </b>
                <p>
                  {t.expectedTime} · {t.to} · {t.bring} · Post {t.expectedSource}
                </p>
                <p className="sub">
                  {score(r).plan ? "Correct plan" : "Plan incomplete, late or incorrect"} ·{" "}
                  {score(r).source ? "Correct source" : "Source incomplete, late or incorrect"}
                </p>
              </div>
            )
          })}
          <label>
            Which step felt least certain?{" "}
            <select value={difficulty} onChange={(e) => feedback(e.target.value)}>
              <option value="">Skip</option>
              {[
                "Finding the pin",
                "Choosing a section",
                "Checking a change",
                "Finding the original",
                "Entering answers",
                "None",
                "Other",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <button className="btn primary" onClick={download}>
            <Download />
            Export anonymous file
          </button>
          <button className="link" onClick={() => ask(true)}>
            Discard this session
          </button>
        </div>
      ) : (
        <TaskView key={phase} task={phase} group={group} done={finish} exit={() => ask(true)} />
      )}
      {confirm && (
        <Modal title="Discard this session?" close={() => ask(false)} small>
          <p>
            All in-memory attempts will be discarded. Files already downloaded must be removed
            separately.
          </p>
          <footer>
            <button className="btn" onClick={() => ask(false)}>
              Back
            </button>
            <button className="btn primary" onClick={() => window.location.reload()}>
              Discard
            </button>
          </footer>
        </Modal>
      )}
    </main>
  )
}
