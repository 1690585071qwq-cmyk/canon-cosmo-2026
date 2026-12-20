# Canon · Class Repost Check

One repost, two exam times. Check what changed for your class and see which source still backs each detail.

**College / University Division · Solo project · Tech for Student & Community Life**

## Inspiration

A classmate reposts the original exam notice. It says 2 p.m., Hall A, one A4 sheet. A teaching assistant has moved everyone to B204. The teacher has moved only Section B to 4 p.m.

Is the repost wrong? A can trust its time. B would arrive two hours early. Both would go to the wrong room.

I chose this synthetic example because an accurate pin already answers “When do I go?” The harder question is **which parts of the message in front of me can I still trust, and why?**

## What it does

[Try the sandbox](https://canon-cosmo-2026.vercel.app/). Choose **Quick guide → Start guided round** or switch sections and open the highlighted time or room. Canon points to the staff member, the decision and the wording behind each detail.

Here is my favorite test. Open **Check a saved pin**. Five of six answers match. Close it, then choose **Teacher tools → Restore 14:00 for B → Preview update → Confirm update**. Check the old pin again.

**Now all six answers match, but one citation is out of date.** A still relies on the first notice. B relies on the teacher’s new decision to move the exam back. Select **Trace this change** to see B’s time move from 14:00 to 16:00 and back.

An unverified rumor leaves the plan alone. A newer teacher notice can raise a warning when selected. A formal disagreement puts only the disputed field on hold until the course lead resolves it.

## How I built it

The web sandbox and Discord connector share TypeScript rules. Each section has separate histories for time, room and materials. A correction names the earlier decision it replaces. That lets the system rebuild the plan even if a copy of an older record arrives last. The connector checks roles, rechecks the original post at confirmation and saves the decision in a PostgreSQL transaction.

A saved pin has a history number. Canon rebuilds that snapshot and compares the body before checking it against current decisions. It cannot verify the sender or when a copy was made. A person still reviews and edits the pin.

## What went wrong

Two exam notices can share 37 of 43 character trigrams (86.05% overlap) while giving different times. Similar wording can suggest a match. It cannot authorize a change.

A teacher asking “Section B starts at 15:30?” could trigger a misleading warning. On [36 fixed English and Chinese examples](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/blob/main/docs/notices.json), the first version gave 11 false alerts on 24 controls. Checking dates, time zones and tentative language brought that to zero on the same controls, while preserving all 12 intended alerts. A later check caught another mistake. A 15:30 door opening could be read as the exam start. It now leaves the start alone. These examples guided development, so unfamiliar wording can still fail.

## What you can verify

[Run the checks](https://canon-cosmo-2026.vercel.app/proof). Try delivering the missing record. All 30 tested arrival orders produced the expected answers and sources. The [engineering report](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/blob/main/docs/evidence.md) includes the individual results, storage tests and failure cases.

[Follow the Discord test](https://canon-cosmo-2026.vercel.app/lab). A single tester switched roles in a private server with synthetic messages. The teacher restored 14:00. A course lead later kept 14:00 after a dispute. The pin still gave the correct time but cited the earlier teacher decision. A manual edit brought all six references up to date.

Discord acknowledged all 51 interactions within three seconds of receipt at the local Gateway. Eight opened forms. All 43 deferred replies carried private flags and returned the expected content. A second person has yet to verify visibility. The public demo runs independently.

## What’s next

The [student exercise](https://canon-cosmo-2026.vercel.app/study) keeps the same messages, search and accurate pin for both methods. It locks the student’s plan after 60 seconds or on submission, then allows 30 seconds to find the time source. The [staff exercise](https://canon-cosmo-2026.vercel.app/study/maintain) includes editing the pin and fixing mistakes.

The [scripted comparison](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/blob/main/docs/evidence.md#what-does-the-extra-check-cost) exposed a cost. With the correct post already known, the pin took two clicks to reach it and Canon took three. Canon puts the link next to the time. Staff also have to preview, confirm and copy each update. No participants have been enrolled. Whether that trade-off helps students or staff remains unmeasured.

## AI and credits

The written plan and synthetic scenario preceded the event. For this solo project, I supplied the brief, prioritized a real Discord test and authorized a private test server and set up access to the dedicated app. During the build window I used OpenAI Codex extensively for design review, implementation, testing, debugging, public project comparisons, deployment, documentation and video production. Codex also operated the private Discord test with synthetic messages and temporary roles. The English narration uses a synthetic Kokoro voice. The app makes no runtime model calls. Staff can enter fields manually, and only authorized roles can confirm changes.

[OpenEvents](https://devpost.com/software/openevents) compares event evidence by field. [Quad](https://devpost.com/software/quad-tqhwdg) tracks campus event revisions. My focus is the same class repost across sections, including a correct value with an outdated citation. [Comparison and search limits](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/blob/main/docs/related.md) · [Code and tool credits](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026#authorship-and-credits) · [Captioned demo](https://canon-cosmo-2026.vercel.app/demo).

## Built with

TypeScript, Next.js, React, PostgreSQL, node-postgres, Discord API, discord.js, Vitest, fast-check, PGlite, Playwright, axe-core, Vercel.
