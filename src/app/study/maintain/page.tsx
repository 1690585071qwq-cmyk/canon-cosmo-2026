"use client"
import { useState, useEffect, useRef } from "react"
import { Brand } from "../../../web/Pieces"
import { ArrowLeft, Clipboard, Download } from "lucide-react"
import {
  maintenance,
  cases,
  compareCost,
  pinText,
  differences,
  type MaintenanceRow,
  type Scenario,
} from "../../../study/maintain"
import "../study.css"
function Trial({
  task,
  n,
  canon,
  finish,
}: {
  task: Scenario
  n: number
  canon: boolean
  finish: (row: MaintenanceRow) => void
}) {
  const { post, before, after } = maintenance(task, n)
  const [pin, change] = useState(pinText(before))
  const [sent, send] = useState(false),
    [preview, review] = useState(false),
    [confirmed, confirm] = useState(false)
  const start = useRef<number | null>(null)
  const [seconds, setSeconds] = useState(0),
    [errors, err] = useState(0),
    [help, ask] = useState(false),
    [manual, mark] = useState(false)
  const [copied, copy] = useState(false),
    [saved, save] = useState(false),
    [checked, verify] = useState(false)
  const [notice, message] = useState("")
  const done = useRef(false)
  function close(expired = false) {
    if (start.current === null || done.current) return
    const ms = Math.min(180000, Math.round(performance.now() - start.current))
    if (!expired && ms < 180000) {
      const clean = (v: string) => v.replace(/\s/g, "").toLowerCase()
      if (
        !saved ||
        !checked ||
        (canon && (!confirmed || (!copied && !manual))) ||
        clean(pin) !== clean(pinText(after))
      ) {
        err((e) => e + 1)
        message(
          "Review both sections, all three values and the post numbers. The timer is still running.",
        )
        return
      }
    }
    done.current = true
    finish({
      task,
      method: canon ? "canon" : "pin",
      step: n + 1,
      ms,
      errors,
      help,
      completed: !expired && ms < 180000,
      manual,
    })
  }
  useEffect(() => {
    if (!sent) return
    const interval = setInterval(
      () => setSeconds(Math.floor((performance.now() - start.current!) / 1000)),
      200,
    )
    return () => clearInterval(interval)
  }, [sent])
  useEffect(() => {
    if (seconds >= 180) close(true)
  }, [seconds])
  return (
    <div className="labGrid">
      <div className="panel maint">
        <div className="labHeading">
          <b>
            {task} · {cases[task].name} · {n + 1} / 3
          </b>
          <span className="tag">{canon ? "Pin + Canon" : "Pin only"}</span>
        </div>
        <h2>Correction #{n + 1}</h2>
        <p className="quoted">{post.text}</p>
        <p className="sub">
          Update both sections’ pin. Keep the format and cite the latest post number for each detail,
          including a return to the old time. Post #0 is the first notice. Each step starts from the
          verified previous pin.
        </p>
        {!sent ? (
          <button
            className="btn primary"
            onClick={() => {
              start.current = performance.now()
              send(true)
            }}
          >
            Send in simulation & start timer
          </button>
        ) : (
          <>
            <b role="timer">Elapsed · {seconds} / 180 s</b>
            {canon && !confirmed && (
              <button className="btn" onClick={() => review(true)}>
                Preview from original
              </button>
            )}
            {canon && preview && !confirmed && (
              <>
                {differences(before, task, n).map((d) => (
                  <div className="entry" key={d.section}>
                    <b>
                      Section {d.section} · {d.field}
                    </b>
                    <span>
                      {d.old} → {d.value}
                    </span>
                  </div>
                ))}
                <button className="btn primary" onClick={() => confirm(true)}>
                  Confirm update
                </button>
              </>
            )}
            {canon && confirmed && (
              <>
                <pre className="pin">{pinText(after)}</pre>
                <button
                  className="btn"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(pinText(after))
                      copy(true)
                    } catch {
                      mark(true)
                      message("Select the summary and copy it manually.")
                    }
                  }}
                >
                  <Clipboard />
                  {copied ? "Copied · paste into pin" : "Copy summary"}
                </button>
              </>
            )}
            <label className="choice">
              <input type="checkbox" checked={help} onChange={(e) => ask(e.target.checked)} />
              Needed assistance
            </label>
            <label className="choice">
              <input type="checkbox" checked={manual} onChange={(e) => mark(e.target.checked)} />
              Manual fallback used
            </label>
          </>
        )}
      </div>
      <div className="panel maint">
        <h2>Shared pin</h2>
        <textarea
          aria-label="Shared pin"
          rows={6}
          value={pin}
          disabled={!sent}
          onChange={(e) => {
            change(e.target.value)
            save(false)
            verify(false)
          }}
        />
        <button className="btn" disabled={!sent} onClick={() => save(true)}>
          Update pin
        </button>
        {saved && (
          <>
            <pre className="pin">{pin}</pre>
            <label className="choice">
              <input type="checkbox" checked={checked} onChange={(e) => verify(e.target.checked)} />I
              reviewed both sections and their sources.
            </label>
          </>
        )}
        {notice && (
          <p role="alert" className="notice">
            {notice}
          </p>
        )}
        <button className="btn primary" disabled={!sent} onClick={() => close()}>
          Declare complete
        </button>
      </div>
    </div>
  )
}
export default function Maintenance() {
  const [first, order] = useState("pin"),
    [role, setRole] = useState("Student volunteer")
  const [active, begin] = useState(false),
    [consent, agree] = useState(false)
  const [rows, append] = useState<MaintenanceRow[]>([])
  const [setupPin, a] = useState(""),
    [setupCanon, b] = useState("")
  const cost = compareCost(rows)
  const task = rows.length < 3 ? "U" : "V"
  function download() {
    const data = {
      version: "maint-1",
      role,
      first,
      setupSeconds: {
        pin: setupPin ? Number(setupPin) : null,
        canon: setupCanon ? Number(setupCanon) : null,
      },
      rows,
      cost,
    }
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    )
    const el = document.createElement("a")
    el.href = url
    el.download = "maintenance.json"
    el.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <main className="study wrap">
      <div className="labNav">
        <Brand />
        <span className="tag">Maintenance · Local simulation</span>
        <a href="/study" className="link">
          <ArrowLeft />
          Exit & discard
        </a>
      </div>
      {!active ? (
        <div className="studyIntro panel">
          <h1>Update the pin</h1>
          <p>
            Six timed corrections across two independent cases. You will edit a shared pin manually, then
            do the same with a copyable summary, or vice versa.
          </p>
          <p className="sub">
            Practice both methods equally before starting. No messages leave this tab. The facilitator
            can download anonymous times and errors at the end. Withdraw by leaving the page. Agree on
            deletion and withdrawal before export.
          </p>
          <label>
            Role
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              {["Student volunteer", "Teaching assistant", "Teacher"].map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            First method for U
            <select value={first} onChange={(e) => order(e.target.value)}>
              <option value="pin">Pin only</option>
              <option value="canon">Pin + Canon</option>
            </select>
          </label>
          <button
            className="link"
            onClick={() => order(crypto.getRandomValues(new Uint8Array(1))[0] % 2 ? "pin" : "canon")}
          >
            Randomize for one participant
          </button>
          <div className="formGrid">
            <label>
              Pin setup (s)
              <input
                type="number"
                min="0"
                value={setupPin}
                onChange={(e) => a(e.target.value)}
                placeholder="Unmeasured"
              />
            </label>
            <label>
              Canon setup (s)
              <input
                type="number"
                min="0"
                value={setupCanon}
                onChange={(e) => b(e.target.value)}
                placeholder="Unmeasured"
              />
            </label>
          </div>
          <label className="agree">
            <input type="checkbox" onChange={(e) => agree(e.target.checked)} />I consent to this
            exercise.
          </label>
          <button
            className="btn primary"
            disabled={
              !consent ||
              [setupPin, setupCanon].some(
                (s) => s !== "" && (!Number.isFinite(Number(s)) || Number(s) < 0),
              )
            }
            onClick={() => begin(true)}
          >
            Begin exercise
          </button>
        </div>
      ) : rows.length < 6 ? (
        <Trial
          task={task}
          n={rows.length % 3}
          key={rows.length}
          canon={(first === "canon") === (task === "U")}
          finish={(r) => append((prev) => [...prev, r])}
        />
      ) : (
        <div className="studyIntro panel">
          <h1>Six attempts recorded</h1>
          {cost.totals.map((t) => (
            <p key={t.method}>
              {t.method === "pin" ? "Pin only" : "Pin + Canon"} · {t.correct}/3 complete ·{" "}
              {t.seconds.toFixed(1)} s · {t.first}/3 correct at first declaration
            </p>
          ))}
          <p>
            {cost.extraSeconds === null
              ? "Incomplete comparison. No time difference estimated."
              : "Canon minus pin · " + cost.extraSeconds.toFixed(1) + " seconds for three updates."}
          </p>
          <button className="btn primary" onClick={download}>
            <Download />
            Export anonymous file
          </button>
        </div>
      )}
    </main>
  )
}
