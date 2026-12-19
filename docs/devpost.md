# Canon · Class Repost Check

One repost, two exam times. Check what changed for your class and see which source still backs each detail.

**College / University Division · Solo project · Tech for Student & Community Life**

## Inspiration

A classmate reposts the original exam notice. It says 2 p.m., Hall A, one A4 sheet. A teaching assistant has moved everyone to B204. The teacher has moved only Section B to 4 p.m.

Is the repost wrong? A can trust its time. B would arrive two hours early. Both would go to the wrong room.

I chose this synthetic example because an accurate pin already answers “When do I go?” The harder question is **which parts of the message in front of me can I still trust, and why?**

## What it does

[Try the sandbox](https://canon-cosmo-2026.vercel.app/). Switch sections and open the highlighted time or room. Canon points to the staff member, the decision and the wording behind each detail.

Here is my favorite test. Open **Check a saved pin**. Five of six answers match. Close it, then choose **Teacher tools → Restore 14:00 for B → Preview update → Confirm update**. Check the old pin again.

**Now all six answers match, but one citation is out of date.** A still relies on the first notice. B relies on the teacher’s new decision to move the exam back. Open **Compare sections** to follow both histories.

An unverified rumor leaves the plan alone. A newer teacher notice can raise a warning when selected. A formal disagreement puts only the disputed field on hold until the course lead resolves it.

## How I built it

The web sandbox and Discord connector share TypeScript rules. Each section has separate histories for time, room and materials. A correction names the earlier decision it replaces. That lets the system rebuild the plan even if a copy of an older record arrives last. The connector checks roles, rechecks the original post at confirmation and saves the decision in a PostgreSQL transaction.

A saved pin has a history number. Canon rebuilds that snapshot and compares the body before checking it against current decisions. It cannot verify the sender or when a copy was made. A person still reviews and edits the pin.

## What went wrong

A teacher asking “Section B starts at 15:30?” could trigger a misleading warning. On [36 fixed English and Chinese examples](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/blob/main/docs/notices.json), the first version gave 11 false alerts on 24 controls. Checking dates, time zones and tentative language brought that to zero on the same controls, while preserving all 12 intended alerts. A later check caught another mistake. A 15:30 door opening could be read as the exam start. It now leaves the start alone. These examples guided development, so unfamiliar wording can still fail.

## What you can verify

[Run the checks](https://canon-cosmo-2026.vercel.app/proof). Try delivering the missing record. All 24 orders of the four saved updates and six orders before the return produced the expected answers and sources. The [engineering report](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/blob/main/docs/evidence.md) covers the web app, PostgreSQL and signed local requests with simulated Discord responses. Live Discord remains untested. The public site uses synthetic data and never scans a chat.

## What’s next

The [student exercise](https://canon-cosmo-2026.vercel.app/study) keeps the same messages, search and accurate pin for both methods. It locks the student’s plan after 60 seconds or on submission, then allows 30 seconds to find the time source. The [staff exercise](https://canon-cosmo-2026.vercel.app/study/maintain) includes editing the pin and fixing mistakes.

No participants have been enrolled. A class pilot, student outcomes and maintenance time remain unmeasured. My next test is whether students find the right evidence faster, and whether that benefit justifies the extra work for staff.

## AI and credits

The written plan and synthetic scenario preceded the event. I selected the scope and evaluation goal for this solo entry. During the build window I used OpenAI Codex extensively for design review, implementation, testing, debugging, public project comparisons, deployment, documentation and video production. The English narration uses a synthetic Kokoro voice. The app makes no runtime model calls. Local rules suggest fields and authorized staff review changes.

[OpenEvents](https://devpost.com/software/openevents) compares event evidence by field. [Quad](https://devpost.com/software/quad-tqhwdg) tracks campus event revisions. My focus is the same class repost across sections, including a correct value with an outdated citation. [Comparison and search limits](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/blob/main/docs/related.md) · [Code and tool credits](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026#authorship-and-credits) · [Captioned demo](https://canon-cosmo-2026.vercel.app/demo).

## Built with

TypeScript, Next.js, React, PostgreSQL, node-postgres, Discord API, discord.js, Vitest, fast-check, PGlite, Playwright, axe-core, Vercel.
