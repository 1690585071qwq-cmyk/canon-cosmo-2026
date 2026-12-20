"use client"

import { useState } from "react"
import { ArrowLeft, ArrowUpRight, ArrowRight, ChevronRight, Download, Check } from "lucide-react"
import { Brand, repo } from "../../web/Pieces"
import { receipts, stats, seconds, findReceipt } from "../../demo/lab"
import "./lab.css"

const scenes = [
  {
    title: "Check the forward",
    role: "Student",
    receipt: "5.1",
    image: "/lab/student-stage.webp",
    headline: "Same post, different start times",
    detail:
      "The forward says 14:00 in Hall A. A still starts at 14:00. B starts at 16:00. Both meet in B204 and can bring one A4 sheet.",
    alt: "Discord marks A’s time as matching and B’s as changed. The room is corrected in both sections.",
  },
  {
    title: "Review a correction",
    role: "Teacher",
    receipt: "5.7",
    image: "/lab/m6-review.webp",
    headline: "A teacher moves B back to 14:00",
    detail:
      "The preview singles out B’s time and the decision it replaces. Only the teacher’s next click saves the change. No room or materials field is rewritten.",
    alt: "Private teacher preview. B time changes from 16:00 to 14:00 against Ref 3, with a separate confirmation button.",
  },
  {
    title: "Catch a stale pin",
    role: "Student",
    receipt: "5.9",
    image: "/lab/old-pin.webp",
    headline: "One answer has expired",
    detail:
      "The teacher has confirmed the new time, but the pinned copy still says 16:00. Canon reports exactly one difference. A staff member still has to edit the pin.",
    alt: "The real pinned message now matches five out of six answers. B’s time changed from Ref 3 to Ref 4.",
  },
  {
    title: "Recheck the forward",
    role: "Student",
    receipt: "5.10",
    image: "/lab/restored-result.webp",
    headline: "Both say 14:00. Who confirmed it?",
    detail:
      "A links to the original teacher notice. B links to the later correction. The old repost is right about the time again, but it cannot explain why.",
    alt: "Discord shows Matches for A and Reconfirmed later for B. The linked 14:00 values have different confirmation times.",
  },
  {
    title: "Pause one field",
    role: "Student",
    receipt: "5.16",
    image: "/lab/hold.webp",
    headline: "Two notices disagree",
    detail:
      "A teacher flags 15:00 against 14:00. A student reopens B from an earlier reply and sees both sources, a request to ask the lead and the still-valid room and materials.",
    alt: "Only B’s time is on hold. Discord links 14:00 and 15:00 separately and keeps B204 and one A4 sheet.",
  },
  {
    title: "Resolve the dispute",
    role: "Course lead",
    receipt: "5.19",
    image: "/lab/decided.webp",
    headline: "Keeping the time creates a new decision",
    detail:
      "The course lead keeps 14:00 and closes the dispute. The new summary cites the ruling as Ref 6. A keeps Ref 1 and the room still cites the TA.",
    alt: "Summary after the ruling. The two sections share 14:00 but cite Ref 1 and Ref 6.",
  },
  {
    title: "Spot a new source",
    role: "Student",
    receipt: "6.1",
    image: "/lab/pin-source.webp",
    headline: "Six right answers. One old reference.",
    detail:
      "The pinned copy from before the dispute gives the right time. Only B’s supporting record has changed, from the teacher’s correction to the lead’s ruling.",
    alt: "All six answers match. Discord singles out B’s 14:00 because Ref 6 has superseded Ref 4.",
  },
  {
    title: "Verify the edited pin",
    role: "Student",
    receipt: "7.1",
    image: "/lab/pin-latest.webp",
    headline: "Six answers and six sources agree",
    detail:
      "After a restart, the tester manually edits the same pinned message and checks it again. This compares the content to saved decisions. It cannot verify who copied it or when.",
    alt: "Discord confirms that every value and reference now matches the saved decisions.",
  },
] as const

// Selected lines from each capture, reflowed for small screens and screen readers.
const excerpts = [
  [
    "Section A · Time · Matches",
    "14:00 · Teacher · 20 Dec, 03:03",
    "Section B · Time · Changed",
    "14:00 → 16:00 · Teacher · 20 Dec, 03:06",
    "Hall A → B204 · TA · 20 Dec, 03:05",
    "one A4 sheet · Teacher · 20 Dec, 03:03",
  ],
  [
    "Review publish · CS101 midterm · UTC+8",
    "Section B returns to 14:00. This replaces my 16:00 update. The room stays the same.",
    "B.time · 16:00 → 14:00 · v2 · Ref 3",
    "Unlisted fields stay unchanged.",
  ],
  [
    "Saved pin · 5 / 6 answers still match",
    "Section B · Time · Value changed · 16:00 Ref 3 → 14:00 Ref 4",
    "Review the current summary with staff.",
  ],
  [
    "Section A · Time · Matches",
    "14:00 · Teacher · 20 Dec, 03:03",
    "Section B · Time · Reconfirmed later",
    "14:00 · Teacher · 20 Dec, 03:22",
    "Hall A → B204 · TA · 20 Dec, 03:05",
    "one A4 sheet · Teacher · 20 Dec, 03:03",
  ],
  [
    "Section B · Time · On hold",
    "14:00 · Teacher · 20 Dec, 03:22 vs 15:00 · Teacher · 20 Dec, 03:31",
    "Ask the course lead. This field is unresolved.",
    "Hall A → B204 · TA · 20 Dec, 03:05",
    "one A4 sheet · Teacher · 20 Dec, 03:03",
  ],
  [
    "Section A · Time 14:00 (Ref 1) · Room B204 (Ref 2) · Materials one A4 sheet (Ref 1)",
    "Section B · Time 14:00 (Ref 6 · manual) · Room B204 (Ref 2) · Materials one A4 sheet (Ref 1)",
    "Ref 6 · Course lead · 20 Dec, 03:33",
  ],
  [
    "Saved pin · 6 / 6 answers still match",
    "Section B · Time · New source · 14:00 Ref 4 → 14:00 Ref 6",
    "Review the current summary with staff.",
  ],
  [
    "Saved pin · 6 / 6 answers still match",
    "All six references match too.",
    "Checks values and references against saved decisions only. Sender and copy time are unverified.",
  ],
] as const

function Walkthrough() {
  const [index, setIndex] = useState(0)
  const [textView, showText] = useState(false)
  const scene = scenes[index]
  const receipt = findReceipt(scene.receipt)
  return (
    <section className="labWalk panel" aria-label="Discord walkthrough">
      <div className="labSteps">
        <h2>Inside the test server</h2>
        <div role="group" aria-label="Choose a step">
          {scenes.map((s, i) => (
            <button key={s.receipt} aria-pressed={index === i} onClick={() => setIndex(i)}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              {s.title}
              <ChevronRight />
            </button>
          ))}
        </div>
        <label>
          Choose a step
          <select
            aria-label="Discord step"
            value={index}
            onChange={(e) => setIndex(Number(e.target.value))}
          >
            {scenes.map((s, i) => (
              <option key={s.receipt} value={i}>
                {i + 1} / {scenes.length} · {s.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="labStory">
        <div className="receiptHeading" aria-live="polite">
          <div>
            <span>
              {scene.role} · {index + 1} of {scenes.length}
            </span>
            <button className="link" aria-pressed={textView} onClick={() => showText(!textView)}>
              Text view
            </button>
          </div>
          <h2>{scene.headline}</h2>
          <p>{scene.detail}</p>
        </div>
        <figure>
          {textView ? (
            <figcaption>
              <b>Selected lines · UTC+8</b>
              {excerpts[index].map((line) => (
                <span key={line}>{line}</span>
              ))}
            </figcaption>
          ) : (
            <img key={scene.image} src={scene.image} alt={scene.alt} />
          )}
        </figure>
        <div className="labActions">
          <div>
            <b>Receipt {scene.receipt}</b>
            <small>
              Initial {receipt.ackMs} ms · Final {seconds(receipt.totalMs)}
            </small>
          </div>
          <div>
            <button
              className="btn"
              aria-label="Previous step"
              disabled={index === 0}
              onClick={() => setIndex(index - 1)}
            >
              <ArrowLeft />
            </button>
            <button className="btn primary" onClick={() => setIndex((index + 1) % scenes.length)}>
              {index + 1 < scenes.length ? "Next" : "Restart"} <ArrowRight />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

function download() {
  const blob = new Blob([JSON.stringify(receipts, null, 2) + "\n"], { type: "application/json" })
  const link = document.createElement("a")
  const url = URL.createObjectURL(blob)
  link.href = url
  link.download = "canon-discord-receipts.json"
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const filters = {
  All: () => true,
  "Private replies": (r: (typeof receipts)[number]) => r.outcome === "delivered",
  Forms: (r: (typeof receipts)[number]) => r.outcome === "modal",
  "Saved decisions": (r: (typeof receipts)[number]) => r.result === "saved",
  "Delayed checks": (r: (typeof receipts)[number]) => r.delayMs > 0,
  "Channel probes": (r: (typeof receipts)[number]) => r.channelTest !== null,
}
function ReceiptBook() {
  const [filter, setFilter] = useState<keyof typeof filters>("All")
  const rows = receipts.filter(filters[filter])
  const idle = receipts.find((r) => r.delayMs && r.gapSeconds && r.gapSeconds > 300)!
  return (
    <section className="labData panel">
      <div className="labActions">
        <h2>Where the time went</h2>
        <button className="btn" onClick={download}>
          <Download /> All receipts
        </button>
      </div>
      <div className="labStats">
        <div>
          <strong>
            {stats.acknowledgements}/{stats.requests}
          </strong>
          Initial replies under 3 s
          <small>
            Median {stats.medianAck} ms · max {stats.maxAck} ms
          </small>
        </div>
        <div>
          <strong>
            {stats.private}/{stats.replies}
          </strong>
          Private replies verified<small>Both flags and final content matched</small>
        </div>
        <div>
          <strong>{seconds(stats.median)}</strong>Median completed reply
          <small>
            {stats.normal} without added delay · p95 {seconds(stats.p95)}
          </small>
        </div>
      </div>
      <p>
        Timing starts when the local Gateway receives an interaction and ends at Discord’s API response.
        The {stats.forms} form openings end at the initial response. The {stats.replies} final replies
        include denials and retries. Only {stats.writes} decisions were saved.
      </p>
      <p>
        After {idle.gapSeconds} seconds between checks, the bot acknowledged in {idle.ackMs} ms, paused
        for {seconds(idle.delayMs)} on purpose and finished in {seconds(idle.totalMs)}. Client rendering
        and Vercel cold starts are outside this measurement.
      </p>
      <details>
        <summary>Inspect all {receipts.length} interactions</summary>
        <div className="labFilter">
          <label>
            Show{" "}
            <select value={filter} onChange={(e) => setFilter(e.target.value as keyof typeof filters)}>
              {Object.keys(filters).map((key) => (
                <option key={key}>{key}</option>
              ))}
            </select>
          </label>
          <span role="status">
            {rows.length} of {receipts.length} receipts
          </span>
        </div>
        <div className="labTable" role="region" aria-label="Gateway receipt list" tabIndex={0}>
          <table>
            <thead>
              <tr>
                {["Run.step", "Role", "Action", "Initial", "Total", "Outcome", "Private"].map(
                  (label) => (
                    <th scope="col" key={label}>
                      {label}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.code}>
                  <th scope="row">{row.code}</th>
                  <td>{row.role}</td>
                  <td>{row.operation}</td>
                  <td>{row.ackMs} ms</td>
                  <td>{seconds(row.totalMs)}</td>
                  <td>{row.outcome === "modal" ? "form" : row.result}</td>
                  <td>
                    {row.outcome === "modal" ? (
                      "n/a"
                    ) : row.ackPrivate && row.finalPrivate ? (
                      <>
                        <Check /> Both
                      </>
                    ) : (
                      "Review"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="sub">
          Run 4 opened with no interactions. The channel probe followed delivery and is excluded from the
          timing. The download includes the delay, gap, content check and probe for each applicable row.
        </p>
      </details>
      <h3>What this check can establish</h3>
      <p>
        Discord marked the responses as private at acknowledgement and delivery. In {stats.absent} of{" "}
        {stats.probes} probes the ordinary channel API could read the selected post but could not
        retrieve the private reply. A second person has yet to check visibility from a separate account.
      </p>
      <p>
        These are engineering observations from one test setup. No student outcomes or staff time savings
        have been measured.
      </p>
    </section>
  )
}

export default function Lab() {
  return (
    <main className="wrap labPage">
      <nav className="nav">
        <Brand />
        <a href="/" className="btn">
          <ArrowLeft /> Sandbox
        </a>
      </nav>
      <div className="eyebrow">
        <span /> Private Discord test · 20 Dec 2026
      </div>
      <h1>One repost, six decisions</h1>
      <p className="labIntro">
        Follow a real Discord test with synthetic notices. One tester switched roles in a private
        channel. These cropped captures show the replies at each step.
      </p>
      <Walkthrough />
      <section className="labClip panel" aria-labelledby="switch-heading">
        <div>
          <div className="eyebrow">Receipts 8.2 to 8.4 · Silent clip</div>
          <h2 id="switch-heading">Watch the source change</h2>
          <p id="switch-summary">
            After the ruling, the tester switches from B to A and back. Both show 14:00. A links to the
            teacher’s original notice. B links to the course lead’s decision.
          </p>
          <small>
            Sampled screen captures with a shorter pause between actions. See the API timings below.
          </small>
        </div>
        <video
          aria-label="Discord section switch after the ruling"
          aria-describedby="switch-summary"
          controls
          playsInline
          muted
          preload="metadata"
          width="620"
          height="314"
          src="/lab/switch.mp4"
        />
      </section>
      <ReceiptBook />
      <footer className="foot">
        <span>Canon · Class Repost Check</span>
        <div>
          <a href="/demo">Watch demo</a>
          <a href="/proof">Run checks</a>
          <a href={repo + "/blob/main/docs/discord.md"}>
            Reproduce the test <ArrowUpRight />
          </a>
        </div>
      </footer>
    </main>
  )
}
