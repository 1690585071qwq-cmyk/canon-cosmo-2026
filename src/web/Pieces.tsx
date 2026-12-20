import { useLayoutEffect, useId, useRef, useState, type ReactNode } from "react"
import {
  Check,
  Copy,
  X,
  ListChecks,
  BookOpen,
  ArrowRightLeft,
  GraduationCap,
  CornerUpRight,
  ShieldCheck,
  Info,
} from "lucide-react"
import { summary, visible } from "../core/read"
import {
  display,
  label,
  timeLabel,
  type Proof,
  type Section,
  type State,
  type Field,
  type Source,
} from "../core/model"
import { extract } from "../extract"
export const repo = "https://github.com/1690585071qwq-cmyk/canon-cosmo-2026"
export function Brand() {
  return (
    <span className="brand">
      <svg aria-hidden="true" viewBox="0 0 48 48">
        <rect width="48" height="48" rx="13" fill="currentColor" />
        <path
          stroke="white"
          strokeLinecap="round"
          strokeWidth="4.5"
          fill="none"
          d="M30 12a13.5 13.5 0 1 0 5.5 19M18 23l5 5 14-14"
        />
      </svg>
      Canon
    </span>
  )
}
export function Plane() {
  return (
    <svg className="plane" viewBox="0 0 192 90" fill="none" aria-hidden="true">
      <path
        d="M2 55C38 84 81 72 85 49C89 22 55 34 65 54C77 78 117 55 128 36"
        stroke="currentColor"
        strokeDasharray="4 6"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
      <path
        d="M117 26L182 6L157 58L143 39L132 48L133 34Z"
        fill="#dce2ff"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M118 26L182 6L133 34L118 26Z"
        fill="#fff"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M132 48L140 36L182 6M141 36L156 57"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  )
}
export function Modal({
  title,
  close,
  children,
  small = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  small?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null),
    id = useId()
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className={small ? "small" : ""}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modalBody">
        <header>
          <h2 id={id}>{title}</h2>
          <button type="button" aria-label="Close" className="icon" onClick={close}>
            <X size={20} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
export function Quote({ source, field }: { source: Source; field?: Field }) {
  const span = field && extract(source.text).spans[field]
  return (
    <q>
      {span ? (
        <>
          {source.text.slice(0, span.start)}
          <mark>{span.raw}</mark>
          {source.text.slice(span.end)}
        </>
      ) : (
        source.text
      )}
    </q>
  )
}
export function ProofText({ proof, section }: { proof: Proof; section: Section }) {
  const { record: r, entry: e } = proof
  const canSee = visible(proof, [section])
  return (
    <div className="proofText">
      <div className="proofTop">
        <span>
          {r.actor.role} ·{" "}
          {r.source.kind === "removed" ? "Source removed" : canSee ? r.source.id : "Restricted"}
        </span>
        <span>v{e.revision}</span>
      </div>
      {canSee &&
        r.source.text &&
        e.manual &&
        r.intent === "publish" &&
        e.key.endsWith(".time") &&
        extract(r.source.text).values.time !== e.value && (
          <small>Original notice for context. The start was entered separately.</small>
        )}
      {canSee && r.source.text && (
        <Quote source={r.source} field={e.manual ? undefined : (e.key.slice(2) as Field)} />
      )}
      {e.manual && (
        <div>
          <strong>{r.intent === "resolve" ? "Course lead ruling" : "Manually confirmed"}</strong> ·{" "}
          {display(e.value)}
        </div>
      )}
      {canSee && r.reason && <p>{r.reason}</p>}
      <small>
        {r.intent === "flag" ? "Flagged" : "Confirmed"} {timeLabel(r.confirmed)} UTC+8 · {r.id}
      </small>
    </div>
  )
}
export function Pin({
  state,
  close,
  success,
  audit,
}: {
  state: State
  close: () => void
  success: boolean
  audit: () => void
}) {
  const [stamp] = useState(() => new Date().toISOString())
  const [copied, copy] = useState("Copy summary")
  const [target, setTarget] = useState("Both")
  const text = summary(state, stamp, target === "Both" ? ["A", "B"] : [target as Section])
  return (
    <Modal title={success ? "Update confirmed" : "Pin summary"} close={close}>
      {success && (
        <p className="fine">
          <ShieldCheck size={18} />
          Saved in this sandbox only.
        </p>
      )}
      <label>
        Visible to
        <select
          value={target}
          onChange={(e) => {
            setTarget(e.target.value)
            copy("Copy summary")
          }}
        >
          <option value="Both">Sections A & B</option>
          <option value="A">Section A</option>
          <option value="B">Section B</option>
        </select>
      </label>
      <pre className="pin">{text}</pre>
      <p className="sub">
        Review the audience before sharing. Copying does not post or update a pinned message.{" "}
        {target !== "Both" && "Only two-section summaries can be checked later."}
      </p>
      <button type="button" className="link" onClick={audit}>
        Check a saved pin
      </button>
      <footer>
        <button className="btn" onClick={close}>
          Done
        </button>
        <button
          className="btn primary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text)
              copy("Copied")
            } catch {
              copy("Select text above to copy")
            }
          }}
        >
          {copied === "Copied" ? <Check /> : <Copy />}
          {copied}
        </button>
      </footer>
    </Modal>
  )
}
export function History({ state, close }: { state: State; close: () => void }) {
  return (
    <Modal title="Update history" close={close}>
      <p className="sub">Confirmed actions in this example. Reading a message never adds a decision.</p>
      <div className="history">
        {[...state.log].reverse().map((r) => (
          <article key={r.id}>
            <div className="proofTop">
              <strong>
                {r.intent === "flag"
                  ? "Discrepancy"
                  : r.intent === "resolve"
                    ? "Resolution"
                    : "Confirmed update"}{" "}
                · {r.id}
              </strong>
              <small>{timeLabel(r.confirmed)} UTC+8</small>
            </div>
            <p>
              {r.actor.role} · {r.source.id}
            </p>
            {r.source.text && <Quote source={r.source} />}
            {r.reason && <p>{r.reason}</p>}
            {r.entries.map((e) => (
              <div key={e.key} className="entry">
                <span>
                  {e.key[0]} · {label[e.key.slice(2) as Field]}
                </span>
                <b>{display(e.value)}</b>
                <small>
                  v{e.revision}{" "}
                  {e.supersedes
                    ? "replaces " + e.supersedes
                    : e.against
                      ? "against " + e.against
                      : "initial"}{" "}
                  {e.resolves.length ? "· closes " + e.resolves.join(", ") : ""}
                </small>
              </div>
            ))}
          </article>
        ))}
      </div>
    </Modal>
  )
}
export function Guide({ close, round }: { close: () => void; round: () => void }) {
  const items = [
    [
      ArrowRightLeft,
      "Switch to Section B",
      "Open the blue time, then the room. Which change came from a teaching assistant?",
    ],
    [
      CornerUpRight,
      "Check a rumor",
      "Try “I heard Section B starts at 17:00?” in Check a message. Compare it with the last confirmation.",
    ],
    [
      GraduationCap,
      "Try a new time",
      "Use Teacher tools. Set B to 15:30, preview and confirm. Repost the original and compare sections.",
    ],
    [
      BookOpen,
      "Restore 14:00",
      "Choose Restore 14:00 in Teacher tools and confirm. Open Compare sections. Which decision puts each class at 14:00?",
    ],
    [
      ListChecks,
      "Check a saved pin",
      "Open the pin from before the change. All six answers match again. Can you find which reference is out of date?",
    ],
  ] as const
  return (
    <Modal title="The one-minute challenge" close={close}>
      <div className="guide">
        {items.map(([Icon, h, p]) => (
          <article key={h}>
            <Icon />
            <div>
              <strong>{h}</strong>
              <p>{p}</p>
            </div>
          </article>
        ))}
      </div>
      <p className="sub">
        <Info size={16} /> The guided round uses a separate copy. Exit to resume your current example.
      </p>
      <footer>
        <a className="link roundStart" href="/lab">
          Discord walkthrough
        </a>
        <button className="btn" onClick={close}>
          Explore freely
        </button>
        <button className="btn primary" onClick={round}>
          Start guided round
        </button>
      </footer>
    </Modal>
  )
}
