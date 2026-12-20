import { useId, useState } from "react"
import { Pin, ArrowRight, ChevronDown } from "lucide-react"
import { type State, type Key, type Section, display } from "../core/model"
import { decisionLabel } from "../core/read"
import { inspectPin, examplePin, unmatchedPin, auditNote, pinTrail } from "../core/pin"
import { Modal, ProofText } from "./Pieces"

function PinEvidence({
  state,
  count,
  field,
  name,
  unchanged,
  traced,
}: {
  state: State
  count: number
  field: Key
  name: string
  unchanged: boolean
  traced?: () => void
}) {
  const [open, show] = useState(false)
  const id = useId()
  const trail = open ? pinTrail(state, count, field) : []
  const text = open ? "Hide evidence" : unchanged ? "View source" : "Trace this change"
  return (
    <section className="pinEvidence">
      <button
        type="button"
        className="link"
        aria-label={text + " for Section " + name}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          if (!open) traced?.()
          show(!open)
        }}
      >
        {text} <ChevronDown aria-hidden="true" />
      </button>
      <div id={id} hidden={!open}>
        {open &&
          (trail.length ? (
            <ol>
              {trail.map(({ atPin, current, proof }) => {
                const flag = proof.record.intent === "flag"
                const hold = state.cells[field].status === "hold"
                const stage = flag
                  ? "Disputed"
                  : current
                    ? "Current"
                    : atPin
                      ? "Saved copy"
                      : proof.record.intent === "resolve"
                        ? "Earlier ruling"
                        : "Earlier update"
                return (
                  <li key={proof.record.id}>
                    <div className="pinStep">
                      <span>
                        {stage}
                        {hold && " · On hold"}
                      </span>
                      <b>{display(proof.entry.value)}</b>
                    </div>
                    <ProofText proof={proof} section={field[0] as Section} />
                  </li>
                )
              })}
            </ol>
          ) : (
            <p className="sub">No confirmed source yet. Ask the course lead.</p>
          ))}
      </div>
    </section>
  )
}

export default function PinReview({
  state,
  close,
  current,
  initialText,
  traced,
}: {
  state: State
  close: () => void
  current: () => void
  initialText?: string
  traced?: () => void
}) {
  const revisions = state.log.map((r, i) => ({
    n: i + 1,
    id: decisionLabel(state, r.id),
  }))
  // The first room update is the last complete snapshot before the time split.
  const split = state.log.findIndex((record) =>
    record.entries.some((e) => e.key === "B.time" && e.supersedes !== null),
  )
  const [index, select] = useState(
    initialText !== undefined ? 0 : split > 0 ? split : Math.max(1, revisions.length - 1),
  )
  const [copy, type] = useState(initialText ?? "")
  const text = index === 0 ? copy : examplePin(state, index)
  const result = inspectPin(state, text)
  const [details, expand] = useState(false)
  return (
    <Modal title="Check a saved pin" close={close}>
      <p className="sub">
        Try a snapshot reconstructed from this sandbox’s history, or paste a full Canon pin from this
        tab. Nothing is sent.
      </p>
      <label>
        Pin to check
        <select
          value={index}
          onChange={(e) => {
            select(Number(e.target.value))
            expand(false)
          }}
        >
          {revisions.map(({ n, id }) => (
            <option key={n} value={n}>
              {n === revisions.length
                ? "Current"
                : n === split
                  ? "Before B changed"
                  : "After update " + n}{" "}
              · {id}
            </option>
          ))}
          <option value="0">Paste a saved copy…</option>
        </select>
      </label>
      {index === 0 ? (
        <label>
          Saved pin text
          <textarea
            maxLength={4000}
            rows={4}
            placeholder="Paste a two-section Canon snapshot…"
            value={copy}
            onChange={(e) => type(e.target.value)}
          />
        </label>
      ) : (
        <details className="earlierPin" key={index}>
          <summary>
            View snapshot #{index}
            {index < revisions.length ? " · historical" : ""}
          </summary>
          <pre className="pin">{text}</pre>
        </details>
      )}
      <div className="pinAudit" aria-live="polite">
        {result ? (
          <>
            <div className={"auditCount" + (result.differences.length ? "" : " complete")}>
              <strong>
                {result.matches} / {result.rows.length}
              </strong>
              <div>
                <b>answers still match</b>
                <p>
                  {result.sourceChanges
                    ? result.sourceChanges +
                      " " +
                      (result.sourceChanges === 1 ? "source has" : "sources have") +
                      " changed despite the same answer."
                    : result.differences.length
                      ? "Review the differences before relying on this pin."
                      : "All six references match too."}
                </p>
              </div>
            </div>
            {(details ? result.rows : result.differences).map((row) => (
              <div key={result.count + row.key} className="auditDiff">
                <b>Section {row.name}</b>
                <span className={"trailFlag " + (row.status === "current" ? "matches" : "")}>
                  {row.status === "current"
                    ? "Current"
                    : row.status === "changed"
                      ? "Value changed"
                      : row.status === "newSource"
                        ? "New source"
                        : row.status === "settled"
                          ? "Now confirmed"
                          : "Ask the lead"}
                </span>
                <div>
                  <span>{row.was}</span>
                  {row.status !== "current" && row.was !== row.now && (
                    <>
                      <ArrowRight aria-label="Now" />
                      <strong>{row.now}</strong>
                    </>
                  )}
                </div>
                <PinEvidence
                  state={state}
                  count={result.count}
                  field={row.key}
                  name={row.name}
                  unchanged={row.status === "current"}
                  traced={
                    row.key === "B.time" &&
                    row.status === "newSource" &&
                    result.matches === 6 &&
                    result.count === split
                      ? traced
                      : undefined
                  }
                />
              </div>
            ))}
            {result.differences.length < result.rows.length && (
              <button
                type="button"
                className="link"
                aria-expanded={details}
                onClick={() => expand(!details)}
              >
                {details ? "Hide matching fields" : "Review all six fields"}
              </button>
            )}
            <p className="sub">{auditNote}</p>
          </>
        ) : (
          text && <p className="formError">{unmatchedPin}</p>
        )}
      </div>
      <footer>
        <button className="btn" onClick={close}>
          Done
        </button>
        <button className="btn primary" onClick={current}>
          <Pin />
          Current summary
        </button>
      </footer>
    </Modal>
  )
}
