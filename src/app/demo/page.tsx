"use client"
import { useRef, useState } from "react"
import { ArrowRight, Download, ArrowUpRight, PlayCircle } from "lucide-react"
import { Brand, repo } from "../../web/Pieces"
import "./video.css"
const chapters = [
  [0, "College / University Division"],
  [6, "One repost, two sections"],
  [28, "Check a forward in Discord"],
  [56, "Restore the original time"],
  [84, "Missed updates and disputes"],
  [112, "The accurate pin comparison"],
  [142, "Try a new time"],
] as const
export default function Demo() {
  const video = useRef<HTMLVideoElement>(null)
  const [at, set] = useState(0)
  return (
    <main className="wrap watch">
      <nav className="nav">
        <Brand />
        <a className="btn primary" href="/">
          Try the sandbox
          <ArrowRight />
        </a>
      </nav>
      <div className="eyebrow">
        <span />
        Cosmo Hacks 2026 · College / University Division
      </div>
      <h1>Does this repost still apply to me?</h1>
      <div className="watchGrid">
        <video
          ref={video}
          controls
          playsInline
          poster="/cover.jpg"
          src="/canon.mp4"
          aria-label="Canon demo, with English narration and open captions"
          preload="metadata"
          onTimeUpdate={(e) => set(e.currentTarget.currentTime)}
        >
          <track kind="captions" srcLang="en" src="/captions.vtt" label="English (also on screen)" />
        </video>
        <section className="panel chapters">
          <h2>Chapters</h2>
          {chapters.map(([time, title], i) => (
            <button
              key={time}
              aria-current={time <= at && at < (chapters[i + 1]?.[0] ?? 161)}
              onClick={async () => {
                const v = video.current!
                v.currentTime = time
                try {
                  await v.play()
                } catch {
                  v.focus()
                }
              }}
            >
              <span>
                {Math.floor(time / 60)}:{String(time % 60).padStart(2, "0")}
              </span>
              {title}
            </button>
          ))}
        </section>
      </div>
      <div className="videoLinks">
        <span>
          <PlayCircle /> 2 min 40 s · Web and Discord · Synthetic notices
        </span>
        <a href="/canon.mp4" download>
          <Download />
          MP4
        </a>
        <a href="/captions.vtt">English captions</a>
        <a href="/proof">Run checks</a>
        <a href="/lab">Discord test</a>
        <a href={repo + "/blob/main/docs/evidence.md"}>
          Evidence
          <ArrowUpRight />
        </a>
      </div>
      <p className="sub">
        Web sandbox and cropped Discord captures with synthetic English narration. One tester switched
        roles. The comparison is a walkthrough. Student outcomes and maintenance time remain unmeasured.
      </p>
    </main>
  )
}
