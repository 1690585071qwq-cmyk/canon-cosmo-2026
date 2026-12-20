"use client"
import { useState } from "react"
import {
  RotateCcw,
  ArrowUpRight,
  CalendarDays,
  Clock3,
  Pin,
  GraduationCap,
  CircleHelp,
  MessagesSquare,
  FileClock,
  ListChecks,
  GitPullRequestArrow,
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Columns2,
  FlaskConical,
} from "lucide-react"
import { type Proposal, type State, sections, slot } from "../core/model"
import { M4, M5, N1, initial } from "../demo/scenario"
import { Brand, Plane, History, Pin as Summary, Guide, repo } from "./Pieces"
import PinReview from "./PinReview"
import Compare from "./Compare"
import Comparison, { type View } from "./Comparison"
import Editor, { type Mode } from "./Editor"
import { advance, Challenge, freshRound, nextPrompt, openedSource, type Round } from "./Challenge"

type Dialog = Mode | "pin" | "saved" | "guide" | "history" | "compare" | "audit"
type Branch = "missed" | "conflict"
const begin = (): View => ({ section: "A", state: initial(), source: M4 })

export default function Sandbox() {
  const [main, setMain] = useState<View>(begin)
  const [other, setOther] = useState<View>()
  const [scenario, setBranch] = useState<Branch>()
  const [round, setRound] = useState<Round>()
  const branch = round ? undefined : scenario
  const [modal, show] = useState<Dialog>()
  const [pastedPin, setPastedPin] = useState<string>()
  function audit(text?: string) {
    setPastedPin(text)
    show("audit")
  }
  const [serial, refresh] = useState(0)
  const current = round?.view ?? other ?? main
  const { state, section, source } = current
  function update(next: Partial<View>, repost = false) {
    if (round) setRound(advance(round, next, repost))
    else (other ? setOther : setMain)({ ...current, ...next })
    refresh((n) => n + 1)
  }
  function toggleRound(active: boolean) {
    setRound(active ? freshRound() : undefined)
    show(undefined)
    refresh((n) => n + 1)
    start()
  }
  function forward(forB = false) {
    update(
      { source: { ...M4, id: "Repost " + serial }, section: forB ? "B" : section, override: undefined },
      true,
    )
  }
  function reset() {
    if (round) return toggleRound(true)
    setMain(begin())
    setOther(undefined)
    setBranch(undefined)
    show(undefined)
    refresh((n) => n + 1)
  }
  function example(b?: Branch) {
    setBranch(b)
    setOther(b ? { state: initial(), section: "B", source: b === "missed" ? N1 : M4 } : undefined)
    refresh((n) => n + 1)
  }
  function save(next: State, p: Proposal) {
    update({ state: next, source: M4, override: undefined, section: p.items[0].key[0] as "A" | "B" })
    show(p.intent === "flag" ? undefined : "saved")
  }
  const close = () => show(undefined)
  const pinActions = (
    <div className="pinActions">
      <button className="link" onClick={() => audit()}>
        <ListChecks /> Check a saved pin
      </button>
      <button className="link" onClick={() => show("pin")}>
        <Pin />
        Pin summary
      </button>
    </div>
  )
  const time = state.cells["B.time"]
  const start = () => {
    window.scrollTo({ top: 0, behavior: "instant" })
  }
  return (
    <>
      <header className="top">
        <div className="wrap nav">
          <div className="identity">
            <Brand />
            <span className="sandbox">
              <FlaskConical />
              Class repost check
            </span>
          </div>
          <nav>
            {!round && (
              <button
                className="quiet guideButton"
                aria-label="Quick guide · One-minute challenge"
                onClick={() => show("guide")}
              >
                <CircleHelp />
                <span>Quick guide</span>
              </button>
            )}
            <button
              className="quiet"
              aria-label={round ? "Restart guided round" : "Reset demo"}
              onClick={reset}
            >
              <RotateCcw />
              <span>{round ? "Restart" : "Reset"}</span>
            </button>
            <button className="btn primary tools" onClick={() => show("publish")}>
              <GraduationCap />
              Teacher tools
            </button>
          </nav>
        </div>
      </header>
      <main className="wrap">
        <div className="intro">
          <div>
            <div className="eyebrow">
              <span />
              Synthetic demo
            </div>
            <h1>CS101 midterm</h1>
            <div className="meta">
              <span>
                <CalendarDays />
                Fri, Jan 15, 2027
              </span>
              <i />
              <span>
                <Clock3 />
                UTC+8
              </span>
            </div>
          </div>
          <Plane />
          <div className="chooser">
            <div className="chooseTitle">
              <span>Last confirmed</span>
              <button type="button" className="link" onClick={() => show("compare")}>
                <Columns2 />
                Compare sections
              </button>
            </div>
            <div className="switch classSwitch" role="group" aria-label="Your section">
              {sections.map((s) => {
                const clock = state.cells[slot(s, "time")]
                const time =
                  clock.status === "hold"
                    ? "On hold"
                    : clock.status === "confirmed"
                      ? clock.current?.entry.value
                      : "Pending"
                return (
                  <button key={s} aria-pressed={section === s} onClick={() => update({ section: s })}>
                    <span>Section {s}</span>
                    <b id={"clock-" + s}>{time}</b>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
        {round && (
          <Challenge
            round={round}
            update={update}
            tools={() => show("publish")}
            pin={() => audit()}
            compare={() => show("compare")}
            exit={() => toggleRound(false)}
            restart={() => toggleRound(true)}
            repost={() => forward(true)}
          />
        )}
        {branch && (
          <section className="branch">
            <div>
              <button className="link" onClick={() => example()}>
                <ArrowLeft />
                Back to main example
              </button>
              <h2>{branch === "missed" ? "Missed update" : "Conflicting notices"} · separate copy</h2>
              <p>
                {branch === "missed"
                  ? "Compare the repost with the teacher’s newer post. Checking alone never updates the record."
                  : time.status === "hold"
                    ? "Only B’s time is on hold. The lead must review both notices."
                    : time.revision > 2
                      ? "The course lead recorded a new ruling."
                      : "A second teacher has a different time from the exam office."}
              </p>
            </div>
            <div className="branchBtns">
              {branch === "missed" ? (
                <>
                  <button
                    className="btn"
                    onClick={() =>
                      update({
                        source: source.id === N1.id ? M4 : N1,
                        section: "B",
                        override: undefined,
                      })
                    }
                  >
                    {source.id === N1.id ? "Check old repost" : "Check teacher post"}
                  </button>
                  {time.revision === 2 && (
                    <button className="btn primary" onClick={() => show("sync")}>
                      Confirm teacher post
                    </button>
                  )}
                </>
              ) : time.status === "hold" ? (
                <button className="btn primary" onClick={() => show("resolve")}>
                  Resolve as lead
                </button>
              ) : time.revision === 2 ? (
                <button className="btn primary" onClick={() => show("flag")}>
                  Flag discrepancy
                </button>
              ) : null}
              <button className="link" onClick={() => example(branch)}>
                <RotateCcw />
                Restart example
              </button>
            </div>
          </section>
        )}
        <div className="sr" aria-live="polite">
          Section {section}.{" "}
          {state.cells[(section + ".time") as "A.time" | "B.time"].status === "hold"
            ? "Time on hold"
            : state.cells[(section + ".time") as "A.time" | "B.time"].current?.entry.value}
          .
        </div>
        <Comparison
          key={serial}
          view={current}
          edit={() => show("check")}
          history={() => show("history")}
          repost={() => forward()}
          opened={round ? (f) => setRound(openedSource(round, f)) : undefined}
        />
        {!branch && !round && (
          <section className="examples">
            <div className="exampleHead">
              <h2>Try another scenario</h2>
              {pinActions}
            </div>
            <div className="scenarioGrid">
              <button
                onClick={() => {
                  update({ source: M5, section: "B", override: undefined })
                  start()
                }}
              >
                <span className="scenarioIcon purple">
                  <MessagesSquare />
                </span>
                <span>
                  <b>Classmate rumor</b>
                  <small>Check a 17:00 claim</small>
                </span>
                <ChevronRight />
              </button>
              <button
                onClick={() => {
                  example("missed")
                  start()
                }}
              >
                <span className="scenarioIcon gold">
                  <FileClock />
                </span>
                <span>
                  <b>Missed update</b>
                  <small>Find an unconfirmed change</small>
                </span>
                <ChevronRight />
              </button>
              <button
                onClick={() => {
                  example("conflict")
                  start()
                }}
              >
                <span className="scenarioIcon coral">
                  <GitPullRequestArrow />
                </span>
                <span>
                  <b>Conflicting notices</b>
                  <small>Flag and resolve a dispute</small>
                </span>
                <ChevronRight />
              </button>
            </div>
          </section>
        )}
        {(branch || round) && pinActions}
      </main>
      <footer className="wrap foot">
        <span>Canon · Cosmo Hacks 2026</span>
        <div>
          <a href="/demo">Watch demo</a>
          <a href="/lab">Discord test</a>
          <a href="/proof">
            <ListChecks />
            Run checks
          </a>
          <a href="/study">
            <BookOpen />
            Study lab
          </a>
          <a href={repo + "/blob/main/docs/evidence.md"} target="_blank" rel="noopener noreferrer">
            Test evidence
            <ArrowUpRight />
          </a>
          <a href={repo} target="_blank" rel="noopener noreferrer">
            GitHub
            <ArrowUpRight />
          </a>
        </div>
      </footer>
      {modal === "compare" ? (
        <Compare view={current} close={close} edit={() => show("publish")} audit={() => audit()} />
      ) : modal === "audit" ? (
        <PinReview
          state={state}
          close={close}
          current={() => show("pin")}
          initialText={pastedPin}
          traced={
            round && nextPrompt(round) === "pin"
              ? () => setRound({ ...round, trace: time.current!.record.id })
              : undefined
          }
        />
      ) : modal === "history" ? (
        <History state={state} close={close} />
      ) : modal === "guide" ? (
        <Guide close={close} round={() => toggleRound(true)} />
      ) : modal === "saved" || modal === "pin" ? (
        <Summary state={state} close={close} audit={() => audit()} success={modal === "saved"} />
      ) : modal ? (
        <Editor
          mode={modal}
          view={current}
          close={close}
          inspectCopy={audit}
          save={save}
          race={(state) => update({ state })}
          compare={(source, section, override) => {
            update({ source, section, override })
            close()
          }}
        />
      ) : null}
    </>
  )
}
