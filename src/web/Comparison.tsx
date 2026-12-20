import { useRef, useState } from "react"
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock3,
  FileText,
  MapPin,
  Forward,
  LockKeyhole,
  MessageSquareText,
  CornerUpRight,
  TriangleAlert,
  ScrollText,
  BookOpen,
  X,
} from "lucide-react"
import { type Result, statusText, check, scopeNote } from "../core/read"
import {
  type Field,
  type Source,
  type State,
  type Section,
  type Values,
  display,
  label,
  timeLabel,
} from "../core/model"
import { ProofText } from "./Pieces"

const symbols = { time: Clock3, room: MapPin, bring: FileText }
function Inline({ r, open, active }: { r: Result; open: () => void; active: boolean }) {
  const ok = ["matches", "reconfirmed"].includes(r.status),
    changed = r.status === "changed"
  const value = r.current?.entry.value
  const hint = ok
    ? "Matches last confirmation"
    : changed
      ? "Changed to " + display(value!)
      : statusText[r.status]
  return (
    <button
      type="button"
      data-testid={"inline-" + r.field}
      className={
        "inline " +
        (ok ? "yes" : changed ? "diff" : "warn") +
        (active ? " chosen" : "") +
        ((value?.length ?? 0) > 14 ? " longValue" : "")
      }
      onClick={open}
      aria-expanded={active}
    >
      {changed ? (
        <>
          <del>{r.span?.raw}</del>
          <ArrowRight aria-hidden="true" />
          <b>{display(value!)}</b>
        </>
      ) : (
        <>
          <b>{r.span?.raw}</b>
          {ok ? <Check /> : <TriangleAlert />}
        </>
      )}
      <span className="sr">{". " + label[r.field] + ". " + hint + ". View source"}</span>
    </button>
  )
}
function InlineText({
  text,
  results,
  open,
  active,
}: {
  text: string
  results: Result[]
  open: (f: Field) => void
  active?: Field
}) {
  const parts: React.ReactNode[] = []
  const prose = (s: string) =>
    s.split(/(?= at $)|(?<=\.) (?=[A-Z])/g).map((v, i) => (
      <span key={i}>
        {i > 0 && <br className="softBreak" />}
        {i > 0 && <span className="gap"> </span>}
        {v}
      </span>
    ))
  let pos = 0
  const sorted = results.filter((r) => r.span).sort((a, b) => a.span!.start - b.span!.start)
  for (const r of sorted) {
    const { start, end, raw } = r.span!
    if (start < pos || raw !== text.slice(start, end)) return <>{text}</>
    parts.push(
      <span key={"text" + pos}>{prose(text.slice(pos, start))}</span>,
      <Inline key={r.field} r={r} open={() => open(r.field)} active={active === r.field} />,
    )
    pos = end
  }
  return (
    <>
      {parts}
      {text.slice(pos)}
    </>
  )
}
export type View = { state: State; section: Section; source: Source; override?: Values }
export default function Comparison({
  view,
  edit,
  repost,
  history,
  opened,
}: {
  view: View
  edit: () => void
  repost: () => void
  history: () => void
  opened?: (f: Field) => void
}) {
  const { state, section, source, override } = view
  const [active, setActive] = useState<Field>()
  const focus = useRef<HTMLElement | null>(null)
  const results = check(state, source, section, override)
  const forward = source.kind === "forward",
    official = source.kind === "official"
  const toggle = (field: Field, inline = false) => {
    if (active === field) {
      close()
      return
    }
    focus.current = document.activeElement as HTMLElement
    setActive(field)
    opened?.(field)
    if (inline)
      requestAnimationFrame(() => {
        const target = document.getElementById("proof-" + field)
        target?.focus({ preventScroll: true })
        if (target && target.getBoundingClientRect().bottom > window.innerHeight)
          target.scrollIntoView({ block: "nearest" })
      })
  }
  function close() {
    setActive(undefined)
    focus.current?.focus()
  }
  const flags = results.filter((r) => !["missing", "matches", "changed"].includes(r.status))
  return (
    <div
      className="comparison"
      onKeyDown={(e) => {
        if (e.key === "Escape" && active) close()
      }}
    >
      <section className="post panel" aria-label="Selected message">
        <div className="postTop">
          <div className="postIcon">
            {forward ? <Forward /> : official ? <BookOpen /> : <MessageSquareText />}
          </div>
          <div>
            <h2>{forward ? "Forwarded message" : official ? "Teacher notice" : "Your message"}</h2>
            <small>
              {forward
                ? "From a classmate · Select a highlight for its source"
                : official
                  ? "Selected original · " + source.id
                  : "Check only · no changes saved"}
            </small>
          </div>
          {forward && <span className="tag">Original · M1</span>}
        </div>
        <div className={"message" + (forward ? " repost" : "")}>
          <InlineText
            text={source.text || "Manual field check"}
            results={results}
            open={(f) => toggle(f, true)}
            active={active}
          />
        </div>
        {flags.map((r) => (
          <div className={"notice " + (r.status === "reconfirmed" ? "info" : "")} key={r.field}>
            <b>
              {label[r.field]} · {statusText[r.status]}
            </b>
            {r.status === "hold"
              ? [r.current, ...r.options].map((p) => p?.entry.value).join(" or ") +
                "? Ask the course lead before deciding."
              : r.status === "pending"
                ? "A required source is missing."
                : r.status === "reconfirmed"
                  ? "This matches the repost again. Open it to see the newer decision."
                  : r.status === "other"
                    ? "This message addresses a different class."
                    : (r.claim || "No clear value") +
                      " in this message. Last confirmed for " +
                      section +
                      " · " +
                      display(r.current!.entry.value) +
                      (r.status === "unconfirmed" ? ". Ask the teacher to confirm." : "")}
          </div>
        ))}
        {override && results.some((r) => r.claim !== undefined && !r.span) && (
          <p className="sub">Manually entered fields are compared separately from the text.</p>
        )}
        <div className="legend">
          <span>
            <Check />
            Matches last confirmation
          </span>
          <span>
            <ArrowRight />
            Changed
          </span>
        </div>
        <div className="postBottom">
          <button className="btn" onClick={edit}>
            <MessageSquareText />
            Check a message
          </button>
          <button className="link" onClick={repost}>
            <CornerUpRight />
            Repost original
          </button>
        </div>
      </section>
      <section className="sources panel" aria-label="Confirmation sources">
        <div className="sourceHead">
          <h2>Sources</h2>
          <span>Section {section}</span>
        </div>
        {results.map((r) => {
          const f = r.field,
            Icon = symbols[f],
            current = r.current,
            record = current?.record,
            expanded = active === f
          return (
            <div key={f} className={"source" + (expanded ? " expanded" : "")}>
              <button
                id={"source-" + f}
                data-testid={"source-" + f}
                className="sourceBtn"
                onClick={() => toggle(f)}
                aria-expanded={expanded}
              >
                <span className="fieldIcon">
                  <Icon />
                </span>
                <span className="fieldText">
                  <small>{label[f]}</small>
                  <strong>
                    {r.status === "hold" || !current
                      ? statusText[r.status]
                      : display(current.entry.value)}
                  </strong>
                  <span>
                    {record && r.status !== "hold"
                      ? record.actor.role + " · " + timeLabel(record.confirmed)
                      : r.status === "hold"
                        ? "Review conflicting sources"
                        : "Ask the teacher"}
                  </span>
                </span>
                <ChevronDown className="chev" />
              </button>
              {expanded && (
                <div id={"proof-" + f} tabIndex={-1} className="evidence">
                  {current && <ProofText proof={current} section={section} />}
                  {r.options.map((p) => (
                    <ProofText proof={p} key={p.record.id} section={section} />
                  ))}
                  <div className={opened ? "roundSourceActions" : undefined}>
                    {opened && (
                      <button
                        className="link"
                        onClick={() => {
                          setActive(undefined)
                          const step = document.getElementById("round-action")
                          step?.focus({ preventScroll: true })
                          step?.scrollIntoView({ block: "center" })
                        }}
                      >
                        Continue round <ArrowRight />
                      </button>
                    )}
                    <button className="link" onClick={close}>
                      <X />
                      Close source
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
        <button className="link historyBtn" onClick={history}>
          <ScrollText />
          View update history
        </button>
      </section>
      <p className="scope">
        <LockKeyhole />
        {scopeNote}
      </p>
    </div>
  )
}
