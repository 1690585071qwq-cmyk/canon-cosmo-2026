import { useState } from "react"
import {
  ArrowRight,
  ChevronDown,
  GraduationCap,
  Pin,
  TriangleAlert,
  Clock3,
  MapPin,
  FileText,
} from "lucide-react"
import { fields, label, display, type Field, type Section } from "../core/model"
import { comparison } from "../core/trail"
import { summary, statusText } from "../core/read"
import { Modal, ProofText } from "./Pieces"
import type { View } from "./Comparison"
import "./compare.css"

const icons = { time: Clock3, room: MapPin, bring: FileText }
type Row = ReturnType<typeof comparison>["rows"][number]
function Trail({ row, field }: { row: Row; field: Field }) {
  const [selected, setSelected] = useState<number>()
  const { chain, options, section } = row
  const onHold = row.status === "hold"
  const latest = chain.length - 1
  const show = selected ?? latest
  const proof = chain[show]
  const old = show < latest
  return (
    <article data-testid={"trail-" + section} className="trailCard">
      <div className="trailTop">Section {section}</div>
      <div className="trailNow">
        <strong>
          {row.current ? display(row.current.entry.value) : onHold ? "On hold" : "Awaiting proof"}
        </strong>
        <span className={"trailFlag " + row.status}>
          {row.status === "matches"
            ? "Matches the post"
            : row.status === "reconfirmed"
              ? "Reconfirmed later"
              : row.status === "changed"
                ? "Changed"
                : row.status === "hold"
                  ? "Ask the lead"
                  : statusText[row.status]}
        </span>
      </div>
      {onHold ? (
        <>
          <p className="trailWarn">
            <TriangleAlert />
            The course lead must resolve this field.
          </p>
          {proof && <ProofText proof={proof} section={section} />}
          {options.map((p) => (
            <ProofText key={p.record.id} proof={p} section={section} />
          ))}
        </>
      ) : proof ? (
        <>
          <div
            className="proofPath"
            aria-label={"Section " + section + " " + label[field] + " decisions"}
            role="group"
          >
            {chain.map((p, i) => (
              <span key={p.record.id}>
                {i > 0 && <ArrowRight aria-hidden="true" />}
                <button
                  type="button"
                  aria-pressed={show === i}
                  data-testid={"path-" + section + "-" + i}
                  aria-label={
                    (field === "time" ? "" : "v" + p.entry.revision + " · ") +
                    "Section " +
                    section +
                    ", " +
                    label[field] +
                    " revision " +
                    p.entry.revision +
                    ", " +
                    display(p.entry.value) +
                    (i === latest ? ", current" : ", superseded")
                  }
                  onClick={() => setSelected(i)}
                >
                  {field === "time" ? display(p.entry.value) : "v" + p.entry.revision}
                </button>
              </span>
            ))}
          </div>
          <div className="trailViewing" aria-live="polite">
            {old ? "Earlier decision · superseded" : "Current decision"}
          </div>
          <ProofText proof={proof} section={section} />
        </>
      ) : (
        <p className="sub">Check with the publisher before using this field.</p>
      )}
    </article>
  )
}
export default function Compare({
  view,
  close,
  edit,
  audit,
}: {
  view: View
  close: () => void
  edit: () => void
  audit: () => void
}) {
  const { source, state, override } = view
  const [field, setField] = useState<Field>("time")
  const [at] = useState(() => new Date().toISOString())
  const report = comparison(state, source, field, override)
  const claim = report.rows[0].claim
  return (
    <Modal close={close} title="Compare sections">
      <div className="sectionCompare">
        <div role="group" aria-label="Compare a field" className="tabs">
          {fields.map((f) => {
            const Icon = icons[f]
            return (
              <button type="button" key={f} aria-pressed={field === f} onClick={() => setField(f)}>
                <Icon />
                {label[f]}
              </button>
            )
          })}
        </div>
        <div className="trailIntro" aria-live="polite">
          <h3>{report.heading}</h3>
          <p>
            {claim !== undefined ? (
              <>
                {override
                  ? "Value checked"
                  : source.kind === "forward"
                    ? "Old repost"
                    : "Selected message"}{" "}
                · <strong>{display(claim)}</strong>.{" "}
              </>
            ) : (
              "The post gives no clear value. "
            )}
            {report.held
              ? "Use only settled fields."
              : report.rows.some((r) => r.status === "unconfirmed")
                ? "Ask the teacher to confirm the new notice."
                : "Choose a revision below to read its source."}
          </p>
        </div>
        <div className="trailGrid">
          {report.rows.map((row) => (
            <Trail key={field + row.section} row={row} field={field} />
          ))}
        </div>
        <details className="realPin">
          <summary>
            <Pin /> Compare with an accurate pin <ChevronDown />
          </summary>
          <p className="sub">
            The same confirmations produce this pin, including references. It gives the plan at a glance.
            The paths above show which parts of the selected post changed and why.
          </p>
          <pre className="pin">{summary(state, at)}</pre>
        </details>
      </div>
      <footer className="trailActions">
        <button className="link" onClick={audit}>
          Check a saved pin
        </button>
        <button className="btn" onClick={close}>
          Done
        </button>
        {!report.held && (
          <button className="btn primary" onClick={edit}>
            <GraduationCap />
            Edit as teacher
          </button>
        )}
      </footer>
    </Modal>
  )
}
