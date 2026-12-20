import { useEffect, useRef } from "react"
import { Check, CornerUpRight, RotateCcw, X } from "lucide-react"
import { type Field } from "../core/model"
import { M4, M5, initial } from "../demo/scenario"
import { type View } from "./Comparison"
import "./challenge.css"

// A self-contained practice copy. The original sandbox and any open scenario stay intact.
export function freshRound() {
  const state = initial()
  return {
    view: { state, section: "A", source: M4 } as View,
    base: state.log.length,
    room: false,
    rumor: false,
    repost: "",
    trace: "",
  }
}
export type Round = ReturnType<typeof freshRound>

export function openedSource(round: Round, field: Field) {
  const { section, source } = round.view
  return field === "room" && section === "B" && source.kind === "forward"
    ? { ...round, room: true }
    : round
}

export function advance(round: Round, next: Partial<View>, repost = false) {
  const view = { ...round.view, ...next }
  const { state, section, source, override } = view
  const decision = state.cells["B.time"].current?.record.id ?? ""
  const rumor = round.room && section === "B" && source.text === M5.text && !override
  return {
    ...round,
    view,
    rumor: round.rumor || rumor,
    repost:
      repost &&
      section === "B" &&
      state.cells["B.time"].current?.entry.value !== state.cells["A.time"].current?.entry.value
        ? decision
        : round.repost,
  }
}

export function nextPrompt(round: Round) {
  const { state, section, source } = round.view
  const edits = state.log.slice(round.base)
  const current = state.cells["B.time"].current
  const first = state.cells["A.time"].current
  const value = current?.entry.value
  const extra = edits.some((e) => e.intent !== "publish" || e.entries.some((f) => f.key !== "B.time"))
  if (!current || !first || state.issues.length || extra || (edits.length && !round.rumor))
    return "recover"
  if (!round.room) {
    if (section !== "B") return "switch"
    return source.kind === "forward" ? "room" : "original"
  }
  if (!round.rumor) return "rumor"
  if (!edits.length) return "edit"
  if (value !== first.entry.value) {
    if (round.repost !== current.record.id) return "repost"
    return "restore"
  }
  if (edits.at(-2)?.id !== round.repost) return "recover"
  return round.trace === current.record.id ? "complete" : "pin"
}

export function Challenge({
  round,
  update,
  tools,
  pin,
  compare,
  exit,
  restart,
  repost,
}: {
  round: Round
  update: (view: Partial<View>) => void
  tools: () => void
  pin: () => void
  compare: () => void
  exit: () => void
  restart: () => void
  repost: () => void
}) {
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    panel.current?.focus({ preventScroll: true })
  }, [])
  const { state } = round.view
  const b = state.cells["B.time"].current?.entry.value
  const a = state.cells["A.time"].current?.entry.value
  const room = state.cells["B.room"].current?.entry.value
  const prompt = nextPrompt(round)
  const copy: Record<typeof prompt, [number, string, string, string, () => void]> = {
    switch: [
      1,
      "Does the same repost work for B?",
      "Switch to B and look for the room correction.",
      "Show Section B",
      () => update({ section: "B" }),
    ],
    original: [
      1,
      "Return to the original forward",
      "Open the room correction on the forwarded exam notice.",
      "Show the forward",
      repost,
    ],
    room: [
      1,
      "Who changed the room?",
      "Open " + room + " in the repost to see who moved both sections.",
      "Open " + room,
      () => {
        const el = document.getElementById("source-room")
        el?.focus()
        if (el?.getAttribute("aria-expanded") === "false") el.click()
      },
    ],
    rumor: [
      2,
      "Can a classmate move the exam?",
      "Check a claim that B starts at 17:00. Watch the confirmed time above.",
      "Check the rumor",
      () => update({ section: "B", source: M5, override: undefined }),
    ],
    edit: [
      3,
      "A check leaves B at " + b,
      "Set only B’s time to 15:30 or another new time. Preview and confirm.",
      "Edit B’s time",
      tools,
    ],
    repost: [
      4,
      "Can an old forward undo your change?",
      "You confirmed " + b + " for B. Share the original again in this copy.",
      "Repost for B",
      repost,
    ],
    restore: [
      5,
      "Your change survived the repost",
      "Choose Restore " + a + " for B in Teacher tools. Preview and confirm.",
      "Open teacher tools",
      tools,
    ],
    pin: [
      6,
      "Both say " + a + ". Does the pin still hold up?",
      "Check the pin from before B changed. Open “Trace this change” for B’s time.",
      "Check earlier pin",
      pin,
    ],
    complete: [
      6,
      "Six answers match. One source changed.",
      "A still cites the first post. B now cites your later confirmation. Compare the two paths.",
      "See both paths",
      compare,
    ],
    recover: [
      0,
      "You took a different path",
      "This round checks one B time after a rumor and a fresh repost. Try again in a fresh copy or exit to resume your work.",
      "Restart round",
      restart,
    ],
  }
  const [step, title, detail, label, act] = copy[prompt]
  const done = prompt === "complete"
  return (
    <section
      ref={panel}
      tabIndex={-1}
      className={"roundPanel" + (done ? " roundDone" : "")}
      aria-label="Guided challenge"
    >
      <div className="roundText" role="status" aria-atomic="true">
        <div className="roundLabel">
          {done ? (
            <>
              <Check /> Challenge complete
            </>
          ) : (
            <>Practice copy {step > 0 && " · " + step + " of 6"}</>
          )}
        </div>
        <h2>{title}</h2>
        <p>{detail}</p>
      </div>
      <div className="roundControls">
        <button id="round-action" className="btn primary" onClick={act}>
          {prompt === "recover" ? <RotateCcw /> : null}
          {label}
          {prompt === "repost" && <CornerUpRight />}
        </button>
        <button className="link" onClick={exit}>
          <X />
          Exit round
        </button>
      </div>
    </section>
  )
}
