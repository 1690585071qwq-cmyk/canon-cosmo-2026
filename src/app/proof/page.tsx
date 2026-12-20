"use client"
import { useState } from "react"
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Download,
  RotateCcw,
  ChevronRight,
  CircleAlert,
  ArrowRight,
} from "lucide-react"
import { Brand, repo } from "../../web/Pieces"
import { type Field, label } from "../../core/model"
import { replayStep, runChecks, sourceExamples, type Run } from "../../demo/proof"
import "./proof.css"

function Snapshot({ run }: { run: Run }) {
  const [index, pick] = useState(0),
    [count, step] = useState(3)
  const { ids } = run.orders[index]
  const { fields, issues, exact, readOnly } = replayStep(ids, count)
  const last = sourceExamples[ids[count - 1]]
  const finished = count === ids.length
  return (
    <section className="panel experiment">
      <div className="proofLead">
        <h2>What if the correction arrives first?</h2>
        <p>
          Four decisions were saved in order. Try delivering the same records out of order. The first
          example holds back D3, the update that D6 replaces.
        </p>
      </div>
      <div className="runGrid">
        <div className="trace">
          <label>
            Delivery order
            <select
              value={index}
              onChange={(e) => {
                const i = Number(e.target.value)
                pick(i)
                step(run.orders[i].ids.length)
              }}
            >
              {run.orders.map(({ ids, exact }, n) => (
                <option key={n} value={n}>
                  {ids.length === 4 ? "T8a" : "T8b"} · {ids.join(" → ")}
                  {exact ? "" : " · mismatch"}
                </option>
              ))}
            </select>
          </label>
          <p className="stepLabel">
            Inspect the first {count} of {ids.length} deliveries
          </p>
          <div className="stepButtons" role="group" aria-label="Number of decisions delivered">
            {ids.map((id, i) => (
              <button
                key={id}
                aria-label={"Through " + id}
                onClick={() => step(i + 1)}
                aria-pressed={count === i + 1}
                className={i < count ? "arrived" : ""}
              >
                {id}
              </button>
            ))}
          </div>
          <div className="proofQuote">
            <b>
              {ids[count - 1]} · {last.role} · {last.source}
            </b>
            <q>{last.text}</q>
          </div>
          <button className="btn primary" onClick={() => step(finished ? 1 : count + 1)}>
            {finished ? "Start again" : "Deliver " + ids[count]}
            {finished ? <RotateCcw /> : <ArrowRight />}
          </button>
        </div>
        <div className="traceResults" aria-live="polite">
          <div className={"runStatus " + (finished && exact ? "good" : "")}>
            {finished && exact ? <CheckCircle2 /> : <CircleAlert />}
            <span>
              {finished
                ? exact
                  ? "All six fields and both reads match"
                  : "Mismatch with expected result"
                : issues.length
                  ? "Missing history · withhold affected answers"
                  : "More records to deliver"}
            </span>
          </div>
          <div className="resultLine headerLine">
            <span>Field</span>
            <span>Now</span>
            <span>Final target</span>
          </div>
          {fields.map((f) => (
            <div className="resultLine" key={f.key}>
              <b>
                {f.key[0]} · {label[f.key.slice(2) as Field]}
              </b>
              <span className={f.status === "pending" ? "waiting" : ""}>
                {f.status === "pending" ? (
                  "Incomplete"
                ) : f.actual.length ? (
                  <>
                    {f.actual[0]}
                    <small>
                      {f.actual[1]} / {f.actual[2]} · v{f.actual[3]}
                    </small>
                  </>
                ) : (
                  "No record"
                )}
              </span>
              <span>
                {f.expected[0]}
                <small>
                  {f.expected[1]} / {f.expected[2]} · v{f.expected[3]}
                </small>
              </span>
            </div>
          ))}
          <p className="sub">
            {readOnly
              ? "Checking the repost in both sections left the records unchanged."
              : "A check changed the records."}
          </p>
        </div>
      </div>
      <details className="runMethod">
        <summary>What counts as a pass?</summary>
        <p>
          T8a replays all 24 orders of D1, D2, D3 and D6. T8b stops before the return to 14:00 and
          replays all six orders of D1, D2 and D3. These are delivery orders of committed records. The
          engine still requires each predecessor.
        </p>
        <p>
          For each complete order the test checks the six values, their decision and message IDs, source
          version, field revision, confirmed status, absence of disputes, and how the repost reads in
          each section. Targets come from{" "}
          <a href={repo + "/blob/main/tests/fixtures/expected.ts"}>handwritten expectations</a>. “v” is
          the field revision.
        </p>
      </details>
    </section>
  )
}
const claim = (values: Record<string, string | undefined>) =>
  Object.entries(values)
    .map(([f, v]) => label[f as Field] + " " + (v ?? "unavailable"))
    .join(", ") || "No alert"
function Notices({ run }: { run: Run }) {
  const [filter, set] = useState("all")
  const rows = run.notices.rows.filter(
    (r) =>
      filter === "all" ||
      (filter === "miss"
        ? !r.exact
        : filter === "quiet"
          ? !Object.keys(r.expected).length
          : !!Object.keys(r.expected).length),
  )
  return (
    <section className="panel experiment">
      <div className="proofLead">
        <h2>Which notices deserve a warning?</h2>
        <p>
          Section B last confirmed 16:00, room B204 and one A4 sheet. Each sample is selected separately
          after that update. A warning asks staff to confirm a possible change. It never writes a new
          value.
        </p>
      </div>
      <div className="noticeTools">
        <label>
          Filter notices
          <select value={filter} onChange={(e) => set(e.target.value)}>
            <option value="all">All cases</option>
            <option value="warn">Expect an alert</option>
            <option value="quiet">Expect no alert</option>
            <option value="miss">Mismatches</option>
          </select>
        </label>
        <p role="status">
          {rows.length} of {run.notices.total} cases
        </p>
      </div>
      <div className="noticeList">
        {rows.map((r) => (
          <article className="noticeItem" key={r.id}>
            <div>
              <b>
                {r.id} · {r.writer}
              </b>
              <q lang={/[\u3400-\u9fff]/.test(r.text) ? "zh" : "en"}>{r.text}</q>
            </div>
            <div>
              <small>Expected</small>
              {claim(r.expected)}
            </div>
            <div>
              <small>Observed</small>
              {claim(r.actual)}
            </div>
            <span className={r.exact ? "passText" : "waiting"}>{r.exact ? "Pass" : "Mismatch"}</span>
          </article>
        ))}
        {!rows.length && <p>No mismatches in these samples.</p>}
      </div>
      <p className="sub">
        These 36 English and Chinese examples were used during development. They measure regression
        coverage. They cannot estimate real-world accuracy.
      </p>
    </section>
  )
}
function download(run: Run) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(run, null, 2)], { type: "application/json" }))
  const a = document.createElement("a")
  a.href = url
  a.download = "canon-synthetic-checks.json"
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export default function ProofPage() {
  const [run, set] = useState(runChecks),
    [counter, increment] = useState(1),
    [pane, select] = useState<"order" | "notice">("order")
  const { orders, notices } = run
  const correct = orders.filter((o) => o.exact).length
  return (
    <main className="wrap proofPage">
      <nav className="nav">
        <Brand />
        <a href="/" className="btn">
          <ArrowLeft />
          Sandbox
        </a>
      </nav>
      <div className="eyebrow">
        <span />
        Synthetic checks · Runs in this tab
      </div>
      <h1>Test the evidence</h1>
      <div className="runIntro">
        <p>
          Replay an out-of-order correction or inspect a warning. These checks use the same rules as the
          sandbox. All inputs are synthetic.
        </p>
        <div>
          <a href="/lab" className="btn">
            Discord test <ArrowRight />
          </a>
          <button className="btn" onClick={() => download(run)}>
            <Download />
            JSON
          </button>
          <button
            className="btn primary"
            onClick={() => {
              set(runChecks())
              increment((n) => n + 1)
            }}
          >
            <RotateCcw />
            Run again
          </button>
        </div>
      </div>
      <div role="status" className="runSummary">
        Run {counter} · {correct + notices.exact} of {orders.length + notices.total} checks passed
      </div>
      <div role="group" aria-label="Choose a test" className="runTabs">
        {(["order", "notice"] as const).map((k) => (
          <button key={k} aria-pressed={pane === k} onClick={() => select(k)}>
            <span>
              <strong>
                {k === "order" ? correct : notices.exact} /{" "}
                {k === "order" ? orders.length : notices.total}
              </strong>
              <b>{k === "order" ? "Delivery orders" : "Notice checks"}</b>
            </span>
            <small>
              {k === "order"
                ? "24 after a return and 6 before it"
                : notices.falseWarnings + " false alerts across " + notices.expectedQuiet + " controls"}
            </small>
            <ChevronRight />
          </button>
        ))}
      </div>
      {pane === "order" ? <Snapshot run={run} /> : <Notices run={run} />}
      <footer className="foot">
        <span>Engineering checks · Student outcomes remain unmeasured</span>
        <div>
          <a href={repo + "/blob/main/docs/evidence.md"}>
            Full report
            <ArrowUpRight />
          </a>
          <a href={repo + "/blob/main/docs/related.md"}>
            Related work
            <ArrowUpRight />
          </a>
          <a href="/study">
            Study lab
            <ArrowRight />
          </a>
        </div>
      </footer>
    </main>
  )
}
