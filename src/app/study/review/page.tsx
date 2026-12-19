"use client"
import { useRef, useState } from "react"
import { ArrowLeft, Download, LockKeyhole, RotateCcw } from "lucide-react"
import { Brand, repo } from "../../../web/Pieces"
import { review, type Review } from "../../../study/reports"
import "../study.css"
import "./review.css"
type Row = Review["groups"][number]
const counts = (n: number, r: Row) => (r.started ? n + " / " + r.started : "Unmeasured")
const seconds = (n: number | null) => (n === null ? "N/A" : Number(n.toFixed(3)) + " s")
const duration = (n: number | null, r: Row) => (r.started ? seconds(n) : "Unmeasured")
const runTitle = (name: string) => (name === "canon" ? "Chat + pin + Canon" : "Chat + pin")
function Outcomes({ data }: { data: Review }) {
  const [which, set] = useState("both")
  const rows = data.groups.filter((r) => r.task === which)
  const pair = data.paired
  return (
    <article className="panel outcomes">
      <div className="labHeading">
        <span className="tag">Plans & sources</span>
        <div className="switch">
          {[
            ["both", "Both tasks"],
            ["X", "X"],
            ["Y", "Y"],
          ].map(([code, title]) => (
            <button key={code} onClick={() => set(code)} aria-pressed={which === code}>
              {title}
            </button>
          ))}
        </div>
      </div>
      <h2>Same chat, same accurate pin</h2>
      <p>
        {data.participants} student {data.participants === 1 ? "file" : "files"} ·{" "}
        {data.groups.slice(0, 2).reduce((n, r) => n + r.started, 0)} total starts · {pair.incomplete}{" "}
        incomplete pairs
      </p>
      <table className="mainStats">
        <thead>
          <tr>
            <th scope="col">Outcome</th>
            {rows.map((r) => (
              <th scope="col" key={r.method}>
                {runTitle(r.method)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Correct plans · 60 s</th>
            {rows.map((r) => (
              <td key={r.method}>{counts(r.plans, r)}</td>
            ))}
          </tr>
          <tr>
            <th scope="row">Correct sources · 30 s</th>
            {rows.map((r) => (
              <td key={r.method}>{counts(r.sources, r)}</td>
            ))}
          </tr>
          <tr>
            <th scope="row">
              Median verification time <small>Successful attempts</small>
            </th>
            {rows.map((r) => (
              <td key={r.method}>{duration(r.verificationMedianSeconds, r)}</td>
            ))}
          </tr>
        </tbody>
      </table>
      <p className="sub">
        All starts count, including failed attempts. Median times use successes only. N/A means no
        successful sample. Compare the two tasks before drawing conclusions.
      </p>
      <details>
        <summary>Errors, omissions and tool use</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Measure</th>
              {rows.map((r) => (
                <th key={r.method} scope="col">
                  {runTitle(r.method)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Median successful plan</th>
              {rows.map((r) => (
                <td key={r.method}>{duration(r.planMedianSeconds, r)}</td>
              ))}
            </tr>
            {["time", "room", "bring"].map((k) => (
              <tr key={k}>
                <th scope="row">
                  {k === "bring" ? "Materials" : k === "time" ? "Time" : "Room"} · wrong / blank
                </th>
                {rows.map((r) => {
                  const fields = r as Record<string, unknown>
                  return (
                    <td key={r.method}>
                      {r.started
                        ? String(fields[k + "_wrong"]) + " / " + String(fields[k + "_missing"])
                        : "Unmeasured"}
                    </td>
                  )
                })}
              </tr>
            ))}
            {(
              [
                ["planTimeouts", "Plan timeouts"],
                ["sourceTimeouts", "Source timeouts"],
                ["planInterrupted", "Plan interrupted"],
                ["sourceInterrupted", "Source interrupted"],
                ["pinOpened", "Opened pin"],
                ["opened", "Opened Canon"],
              ] as const
            ).map(([key, text]) => (
              <tr key={key}>
                <th scope="row">{text}</th>
                {rows.map((r) => (
                  <td key={r.method}>
                    {key === "opened" && r.method === "pin" ? "Unavailable" : counts(r[key], r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <p className="sub">
        Paired plans across both tasks · {pair.both} both right · {pair.pinOnly} pin only right ·{" "}
        {pair.canonOnly} Canon only right · {pair.neither} neither right.
      </p>
    </article>
  )
}
function Costs({ rows }: { rows: Review["maintainers"] }) {
  return (
    <>
      {rows.map((m, index) => (
        <article className="panel outcomes" key={index}>
          <span className="tag">
            Maintainer {index + 1} · {m.role}
          </span>
          <h2>Three updates including pin edits</h2>
          <p>U started with {m.first === "pin" ? "pin only" : "Canon"}. V used the other method.</p>
          <table>
            <thead>
              <tr>
                <th scope="col">Measure</th>
                {m.totals.map((t) => (
                  <th scope="col" key={t.method}>
                    {t.method === "pin" ? "Pin only" : "Pin + Canon"}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Setup</th>
                {m.totals.map((t) => (
                  <td key={t.method}>
                    {m.setupSeconds[t.method] === null
                      ? "Unmeasured"
                      : seconds(m.setupSeconds[t.method])}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Elapsed</th>
                {m.totals.map((t) => (
                  <td key={t.method}>{seconds(t.seconds)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">First / final correct</th>
                {m.totals.map((t) => (
                  <td key={t.method}>
                    {t.first} / {t.correct}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
          <p>
            {m.extraSeconds === null
              ? "Incomplete. No time difference estimated."
              : "Canon minus pin · " +
                seconds(m.extraSeconds) +
                " total · " +
                seconds(m.perUpdate) +
                " per update."}
          </p>
          <details>
            <summary>Individual steps, assistance and rework</summary>
            {m.steps.map((s) => (
              <p key={s.task + s.step}>
                {s.task}
                {s.step} · {s.completed ? "Completed" : "Incomplete"} · {seconds(s.ms / 1000)} ·{" "}
                {s.errors} failed declarations{s.help ? " · Assisted" : ""}
                {s.manual ? " · Manual fallback" : ""}
              </p>
            ))}
          </details>
        </article>
      ))}
    </>
  )
}
export default function LocalReview() {
  const [data, set] = useState<Review>()
  const [error, report] = useState(""),
    [busy, reading] = useState(false)
  const form = useRef<HTMLInputElement>(null)
  function reset() {
    set(undefined)
    report("")
    if (form.current) form.current.value = ""
  }
  async function load(files: File[]) {
    reset()
    if (!files.length) return
    reading(true)
    try {
      if (files.length > 120 || files.some((f) => f.size > 65536))
        throw Error("Choose up to 120 original JSON files, each under 64 KB.")
      const parsed = await Promise.all(files.map(async (file) => JSON.parse(await file.text())))
      set(review(parsed))
    } catch (e) {
      report(
        e instanceof SyntaxError
          ? "Invalid JSON. Choose only the original exercise exports."
          : e instanceof Error
            ? e.message
            : "Could not read this selection.",
      )
    } finally {
      reading(false)
    }
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    )
    const a = document.createElement("a")
    a.href = url
    a.download = "canon-review-private.json"
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <main className="study wrap review">
      <div className="labNav">
        <Brand />
        <span className="tag">Facilitator · Local review</span>
        <a className="link" href="/study">
          <ArrowLeft />
          Study lab
        </a>
      </div>
      <header className="panel outcomes">
        <div className="eyebrow">
          <LockKeyhole size={15} /> Files stay in this tab
        </div>
        <h1>Review the exercise</h1>
        <p>
          Choose all consented student and maintainer JSON exports for one round. Each selection replaces
          the previous one. Exclude practice, withdrawn and automated sessions.
        </p>
        <label>
          Local exercise files
          <input
            type="file"
            ref={form}
            accept="application/json,.json"
            multiple
            disabled={busy}
            onChange={(e) => load(Array.from(e.target.files ?? []))}
          />
        </label>
        <p className="sub">
          Reconcile counts with your private start log. A missing export cannot be inferred. This browser
          does not verify recruitment or consent. Keep individual maintenance times private until cleared
          for sharing.
        </p>
        {error && (
          <p role="alert" className="formError">
            {error}
          </p>
        )}
        {data && (
          <div className="studyRow">
            <button className="btn primary" onClick={download}>
              <Download />
              Save private summary
            </button>
            <button className="link" onClick={reset}>
              <RotateCcw />
              Clear results
            </button>
          </div>
        )}
      </header>
      {data && (
        <>
          {data.participants > 0 ? <Outcomes data={data} /> : <p>Student outcomes unmeasured.</p>}
          {data.maintainers.length ? (
            <Costs rows={data.maintainers} />
          ) : (
            <p>Maintenance costs unmeasured.</p>
          )}
        </>
      )}
      <p className="sub">
        The saved summary excludes student codes and raw answers. It includes individual maintainer
        measurements.{" "}
        <a className="link" href={repo + "/blob/main/docs/protocol.md"}>
          Study protocol
        </a>
      </p>
    </main>
  )
}
