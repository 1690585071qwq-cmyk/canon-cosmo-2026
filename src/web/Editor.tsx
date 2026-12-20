import { useRef, useState } from "react"
import {
  ArrowRight,
  ClipboardPaste,
  SlidersHorizontal,
  TriangleAlert,
  Check,
  RotateCcw,
  ChevronLeft,
} from "lucide-react"
import { resemblesPin } from "../core/pin"
import { noticeConcern } from "../extract/context"
import { clockPattern, extract, otherExam, same } from "../extract"
import { preview, commit } from "../core/write"
import { disputeReview } from "../core/read"
import {
  type Section,
  type Field,
  type Proposal,
  type Values,
  type Source,
  type Actor,
  type State,
  fields,
  sections,
  label,
  display,
  permitted,
  slot,
  selections,
} from "../core/model"
import { ta, teacher, second, lead, student, makeSource, M6, M5, N1, S1 } from "../demo/scenario"
import type { View } from "./Comparison"
import { Modal, Quote } from "./Pieces"
export type Mode = "check" | "publish" | "flag" | "resolve" | "sync"
type Props = {
  mode: Mode
  inspectCopy: (text: string) => void
  view: View
  close: () => void
  compare: (src: Source, s: Section, values: Values) => void
  save: (state: State, p: Proposal) => void
  race: (state: State) => void
}
function defaults(mode: Mode, state: State) {
  if (mode === "sync") return N1
  if (mode === "flag") return S1
  if (mode === "resolve") return makeSource("Ruling", "", lead, "", "manual")
  const current = state.cells["B.time"].current?.entry.value
  if (mode === "publish")
    return makeSource(
      "Teacher draft",
      "Section B starts at " + (current === "15:30" ? "16:30" : "15:30") + ".",
      teacher,
      "",
      "manual",
    )
  return makeSource("Paste", "", student, "", "paste")
}
const verifyHint = "Verify the exam start and check the box, or uncheck Time."
const roleFor = (mode: Mode) =>
  mode === "check" ? student : mode === "flag" ? second : mode === "resolve" ? lead : teacher
const titles: Record<Mode, string> = {
  check: "Check a message",
  publish: "Teacher tools",
  flag: "Flag discrepancy",
  resolve: "Resolve discrepancy",
  sync: "Confirm teacher notice",
}
const now = () => new Date().toISOString()
function currentTime(state: State) {
  return state.cells["B.time"].current?.entry.value
}
export default function Editor({ mode, view, close, compare, save, race, inspectCopy }: Props) {
  const { state } = view
  const check = mode === "check",
    resolve = mode === "resolve",
    flag = mode === "flag",
    editable = check || mode === "publish"
  const seed = defaults(mode, state),
    parsed = extract(seed.text)
  const [who, setWho] = useState<Actor>(roleFor(mode))
  const [source, setSource] = useState(seed),
    [text, setText] = useState(mode === "publish" ? "" : seed.text)
  const [scope, setScope] = useState<Section[]>(resolve ? ["B"] : parsed.scope)
  const [values, setValues] = useState<Values>(parsed.values)
  const [selected, setSelected] = useState<Field[]>(
    resolve ? ["time"] : fields.filter((f) => parsed.values[f]),
  )
  const [verifiedStart, setVerifiedStart] = useState(false)
  const verifyBox = useRef<HTMLInputElement>(null)
  const [reason, setReason] = useState(
    flag ? "The exam office schedule conflicts with the teacher’s announcement." : "",
  )
  const [manual, setManual] = useState(false),
    [error, setError] = useState("")
  const [p, setPreview] = useState<Proposal>(),
    [failure, setFailure] = useState(false)
  const [clear, setClear] = useState<Field[]>([])
  const [event, setEvent] = useState("midterm")
  const [raced, setRaced] = useState(false)
  const act = flag ? "flag" : resolve ? "resolve" : "publish"
  const parsedText = extract(text)
  const sourceValues = parsedText.values
  const warnings = parsedText.warnings.filter((w) => !w.startsWith("Select"))
  const denied = (f: Field) =>
    !check && scope.some((s) => !permitted(who, state.course, slot(s, f), act))
  const reviewStart =
    mode === "publish" &&
    !!parsedText.timeReview &&
    selected.includes("time") &&
    !!values.time &&
    clockPattern.test(values.time.trim()) &&
    values.time.trim() !== sourceValues.time &&
    !denied("time")
  const concern = noticeConcern(text, state.course.date)
  const pinMode = editable && resemblesPin(text)
  const confirmText = flag ? "Confirm discrepancy" : resolve ? "Confirm resolution" : "Confirm update"
  function fill(t: string, from?: Source) {
    setSource(from ?? makeSource("Draft", t, who, "", check ? "paste" : "manual"))
    setText(t)
    const x = extract(t)
    setValues(x.values)
    setScope(check && x.scope.length > 1 ? [] : x.scope)
    setSelected(fields.filter((f) => x.values[f] !== undefined))
    setError("")
    setVerifiedStart(false)
    setManual(false)
    setClear([])
    const issue = noticeConcern(t, state.course.date)
    setEvent(otherExam(t) || issue?.kind === "date" || issue?.kind === "zone" ? "" : "midterm")
  }
  function restore() {
    const prior = currentTime(state)
    if (!prior) return
    const seed =
      prior === "16:00" && state.cells["B.time"].current?.record.source.id === "M3"
        ? M6
        : makeSource(
            "Restore",
            "Section B returns to 14:00. This replaces my " +
              prior +
              " update. The room stays the same.",
            teacher,
            now(),
          )
    setWho(teacher)
    fill(seed.text, seed)
  }
  function choose(f: Field, on: boolean) {
    if (f === "time") {
      setVerifiedStart(false)
      setError("")
    }
    setSelected((prev) => (on ? [...new Set([...prev, f])] : prev.filter((v) => v !== f)))
  }
  function prepare() {
    setError("")
    try {
      if (check && pinMode) return inspectCopy(text)
      if (concern && (!check || concern.kind !== "wording")) throw Error(concern.message)
      if (otherExam(text))
        throw Error("This looks like a different exam. Check the course or edit the message.")
      if (!event) throw Error("Confirm that this is the CS101 midterm before continuing.")
      if (!scope.length) throw Error("Select the intended section.")
      if (!selected.length) throw Error("Select at least one field. You can enter it manually.")
      const chosen: Values = {}
      for (const f of selected) {
        const v = values[f]?.trim()
        if (clear.includes(f)) {
          chosen[f] = ""
          continue
        }
        if (!v) throw Error("Enter " + label[f].toLowerCase() + " or uncheck that field.")
        if (f === "time" && !clockPattern.test(v))
          throw Error("Use 24-hour HH:mm time, for example 16:00.")
        chosen[f] = v
      }
      if (reviewStart && !verifiedStart) {
        verifyBox.current?.focus({ preventScroll: true })
        verifyBox.current?.parentElement?.scrollIntoView({ block: "center", behavior: "instant" })
        throw Error(verifyHint)
      }
      const at = now(),
        seq = state.log.length + 1
      if (check) {
        compare(
          { ...source, text, kind: "paste", sent: null, received: at, author: student },
          scope[0],
          chosen,
        )
        return
      }
      const isRestore = source.id === "M6" && !state.log.some((x) => x.id === "D6")
      const id = isRestore ? "D6" : (flag ? "C" : resolve ? "R" : "U") + seq
      const verified = source.kind === "official" && source.author?.id === who.id && text === source.text
      const finalSource = verified
        ? { ...source, id: source.id === "Restore" ? "Post " + seq : source.id }
        : makeSource("Edit " + seq, text, who, at, "manual")
      setPreview(
        preview(state, {
          id,
          actor: who,
          intent: act,
          at,
          source: finalSource,
          changes: selections(scope, chosen),
          manualTime: reviewStart && verifiedStart,
          reason,
        }),
      )
    } catch (e) {
      setError((e as Error).message)
    }
  }
  function confirm() {
    if (!p) return
    try {
      if (failure) {
        setFailure(false)
        throw Error("Simulated save failed. Nothing changed. Retry this preview.")
      }
      const next = commit(state, p, who, now())
      save(next, p)
    } catch (e) {
      setError((e as Error).message)
    }
  }
  function concurrent() {
    if (!p) return
    const at = now(),
      first = p.items[0],
      field = first.key.slice(2) as Field
    const value =
      field === "time"
        ? first.old === "17:30"
          ? "18:00"
          : "17:30"
        : field === "room"
          ? same(field, first.old ?? "", "Lab 417")
            ? "Lab 314"
            : "Lab 417"
          : same(field, first.old ?? "", "Pencil")
            ? "Pen"
            : "Pencil"
    const other = preview(state, {
      actor: second,
      id: "Parallel " + state.log.length,
      intent: "publish",
      source: makeSource("Other " + state.log.length, "", second, at, "manual"),
      at,
      changes: selections([first.key[0] as Section], { [field]: value }),
    })
    race(commit(state, other, second, at))
    setRaced(true)
  }
  const head = state.cells["B.time"]
  const inlineWarning = reviewStart && error === verifyHint
  const errorUI = error && (
    <div role="alert" className="formError">
      <TriangleAlert />
      {error}
    </div>
  )
  if (p)
    return (
      <Modal
        title={resolve ? "Review ruling" : flag ? "Review discrepancy" : "Preview update"}
        close={close}
      >
        <p className="sub">
          Simulated {who.role.toLowerCase()} · {state.course.label} · Jan 15, 2027 · UTC+8
        </p>
        {p.source.text && (
          <div className="quoted">
            <Quote source={p.source} />
          </div>
        )}
        {p.manualTime && (
          <p className="startReview" role="status">
            <TriangleAlert aria-hidden="true" />
            <span>
              <strong>Manual exam start</strong> You verified this time separately. Confirming will
              replace the current start with your entry.
            </span>
          </p>
        )}
        {p.items.map((i) => {
          if (p.intent !== "publish") {
            const { rows, outcome } = disputeReview(state, i, p.intent)
            return (
              <div className="change conflictReview" key={i.key}>
                <strong>
                  Section {i.key[0]} · {label[i.key.slice(2) as Field]} · v{i.expectedRevision}
                </strong>
                <dl>
                  {rows.map((r) => (
                    <div key={r.ref}>
                      <dt>{r.kind}</dt>
                      <dd>{r.value}</dd>
                      <dd>{r.ref}</dd>
                    </div>
                  ))}
                </dl>
                <b>{outcome}</b>
                {resolve && (
                  <small>This ruling becomes the new source and closes every dispute shown.</small>
                )}
              </div>
            )
          }
          return (
            <div className="change" key={i.key}>
              <strong>
                Section {i.key[0]} · {label[i.key.slice(2) as Field]}
              </strong>
              <div>
                {i.old === null ? "Unset" : display(i.old)}
                <ArrowRight />
                <b>{display(i.value)}</b>
              </div>
              <small>
                {i.previous ? "Replaces " + i.previous : "First decision"} · v{i.expectedRevision}{" "}
                {i.manual ? "· Manual entry" : "· From original"}
              </small>
            </div>
          )
        })}
        {p.reason && <p>{p.reason}</p>}
        {p.intent === "publish" && p.items.length < selected.length * scope.length && (
          <p className="sub">
            Matching entries keep their existing sources. Only differences are listed.
          </p>
        )}
        <p className="sub">
          {flag
            ? "Students will see both options and a prompt to ask the course lead. Other fields stay unchanged."
            : scope.length === 1
              ? "Section " +
                (scope[0] === "B" ? "A" : "B") +
                " and all unselected fields stay unchanged."
              : "All unselected fields stay unchanged."}
        </p>
        {mode === "publish" && (
          <details>
            <summary>Test a failed or stale save</summary>
            <label className="choice">
              <input type="checkbox" checked={failure} onChange={(e) => setFailure(e.target.checked)} />
              Simulate one save failure
            </label>
            <button className="link" disabled={raced} onClick={concurrent}>
              Simulate concurrent edit
            </button>
            {raced && (
              <p className="sub">Another teacher just confirmed a change. Try this older preview.</p>
            )}
          </details>
        )}
        {errorUI}
        <footer>
          <button
            className="btn"
            onClick={() => {
              setPreview(undefined)
              setError("")
              setRaced(false)
            }}
          >
            <ChevronLeft />
            Edit fields
          </button>
          <button className="btn primary" onClick={confirm}>
            <Check />
            {confirmText}
          </button>
        </footer>
      </Modal>
    )
  return (
    <Modal title={titles[mode]} close={close}>
      <div className="formTop">
        <span className="tag">Simulated {who.role}</span>
        {mode === "publish" && (
          <button
            className="link"
            onClick={() => {
              setVerifiedStart(false)
              setWho(who === ta ? teacher : ta)
              setError("")
            }}
          >
            Switch to {who === ta ? "teacher" : "TA"}
          </button>
        )}
        {check && <span className="sub">Only in this tab</span>}
      </div>
      {editable && (
        <div className="tabs">
          <button aria-pressed={!manual} onClick={() => setManual(false)}>
            <ClipboardPaste />
            Paste text
          </button>
          <button aria-pressed={manual} onClick={() => setManual(true)}>
            <SlidersHorizontal />
            Edit fields
          </button>
        </div>
      )}
      {editable && !manual && (
        <label>
          {check ? "Message" : "Message (optional)"}
          <textarea
            rows={3}
            maxLength={2000}
            value={text}
            placeholder="Paste a class message in English or Chinese…"
            onPaste={(e) => {
              if (e.clipboardData.files.length) {
                e.preventDefault()
                setError("Images cannot be read here. Paste text or edit fields.")
              }
            }}
            onChange={(e) => fill(e.target.value)}
          />
        </label>
      )}
      {pinMode ? (
        <p className={check ? "sub" : "danger"}>
          {check
            ? "Canon snapshot detected. Check all six fields against saved decisions."
            : "A saved pin is not an original notice. Paste a staff announcement or clear the text."}
        </p>
      ) : (
        <>
          {mode === "publish" && source.id === "Teacher draft" && (
            <p className="sub">
              A sample edit is ready for Section B. Adjust the fields or paste a notice to replace it.
            </p>
          )}
          {editable && concern && (!check || concern.kind !== "wording") && (
            <p className="danger">{concern.message}</p>
          )}
          {editable && manual && text && <div className="quoted">{text}</div>}
          {mode === "publish" && (
            <button className="link" onClick={restore} disabled={currentTime(state) === "14:00"}>
              <RotateCcw />
              Restore 14:00 for B
            </button>
          )}
          {check && (
            <button className="link" onClick={() => fill(M5.text, M5)}>
              Try a 17:00 rumor
            </button>
          )}
          {!editable && !resolve && (
            <div className="quoted">
              <Quote source={source} />
            </div>
          )}
          {editable && warnings.length > 0 && (
            <p className="sub" role="status">
              {warnings.join(" ")}{" "}
              {mode === "publish" && parsedText.timeReview && !sourceValues.time
                ? "Leave Time blank, or enter a start you verified separately."
                : "Review the fields below."}
            </p>
          )}
          <div className="formGrid">
            <label>
              Event
              <select
                value={event}
                onChange={(e) => {
                  setVerifiedStart(false)
                  setError("")
                  setEvent(e.target.value)
                }}
              >
                <option value="">Choose event</option>
                <option value="midterm">CS101 midterm</option>
              </select>
            </label>
            <label>
              Section
              <select
                value={scope.join("")}
                disabled={!editable}
                onChange={(e) => {
                  setVerifiedStart(false)
                  setError("")
                  setScope(e.target.value.split("") as Section[])
                }}
              >
                <option value="">Choose section</option>
                <option value="A">Section A</option>
                <option value="B">Section B</option>
                {!check && <option value="AB">Both sections</option>}
              </select>
            </label>
          </div>
          <p className="sub">Friday, January 15, 2027 · UTC+8</p>
          {resolve ? (
            <fieldset>
              <legend>Choose the confirmed time for B</legend>
              {[head.current!, ...head.disputes].map((x) => (
                <label className="choice" key={x.record.id}>
                  <input
                    type="radio"
                    name="ruling"
                    checked={values.time === x.entry.value}
                    onChange={() => setValues({ time: x.entry.value })}
                  />
                  {x.entry.value} · {x.record.source.id} · {x.record.actor.role}
                </label>
              ))}
            </fieldset>
          ) : (
            <fieldset>
              <legend>{check ? "Fields to compare" : "Only selected fields will change"}</legend>
              {(editable ? fields : (["time"] as Field[])).map((f) => (
                <div key={f}>
                  <div className="editRow">
                    <label className="choice">
                      <input
                        type="checkbox"
                        disabled={!editable}
                        checked={selected.includes(f)}
                        onChange={(e) => choose(f, e.target.checked)}
                      />
                      {label[f]}
                    </label>
                    <input
                      type="text"
                      autoComplete="off"
                      aria-label={label[f] + " value"}
                      maxLength={f === "time" ? 5 : 80}
                      disabled={!editable || clear.includes(f)}
                      placeholder={f === "time" ? "HH:mm" : "Enter " + label[f].toLowerCase()}
                      value={values[f] ?? ""}
                      onChange={(e) => {
                        setValues({ ...values, [f]: e.target.value })
                        choose(f, !!e.target.value)
                      }}
                    />
                    {mode === "publish" && f !== "time" && (
                      <label className="choice clear">
                        <input
                          type="checkbox"
                          checked={clear.includes(f)}
                          onChange={(e) => {
                            setClear(e.target.checked ? [...clear, f] : clear.filter((x) => x !== f))
                            choose(f, e.target.checked || !!values[f])
                          }}
                        />
                        Clear
                      </label>
                    )}
                  </div>
                  {f === "time" && reviewStart && (
                    <label className="startReview">
                      <input
                        type="checkbox"
                        ref={verifyBox}
                        checked={verifiedStart}
                        onChange={(e) => {
                          setVerifiedStart(e.target.checked)
                          setError("")
                        }}
                      />
                      <span>
                        I verified <strong>{values.time}</strong> separately as the exam start for{" "}
                        {scope.length === 2
                          ? "both sections"
                          : scope.length
                            ? "Section " + scope[0]
                            : "the selected section"}
                        . Save it as a manual decision.
                      </span>
                    </label>
                  )}
                  {f === "time" && inlineWarning && errorUI}
                  {selected.includes(f) && denied(f) && (
                    <small className="danger">
                      No permission to change {label[f].toLowerCase()}. Uncheck it.
                    </small>
                  )}
                  {selected.includes(f) && sourceValues[f] && sourceValues[f] !== values[f] && (
                    <small>Original · {sourceValues[f]} — your entry will be marked manual.</small>
                  )}
                </div>
              ))}
            </fieldset>
          )}
          {(flag || resolve) && (
            <label>
              Reason
              <textarea
                rows={2}
                value={reason}
                maxLength={300}
                onChange={(e) => setReason(e.target.value)}
                placeholder="What did you verify?"
              />
            </label>
          )}
        </>
      )}
      {!inlineWarning && errorUI}
      <footer>
        <button className="btn" onClick={close}>
          Cancel
        </button>
        <button className="btn primary" disabled={pinMode && !check} onClick={prepare}>
          {check
            ? pinMode
              ? "Check saved pin"
              : "Check only"
            : flag
              ? "Preview discrepancy"
              : resolve
                ? "Preview ruling"
                : "Preview update"}
          <ArrowRight />
        </button>
      </footer>
    </Modal>
  )
}
