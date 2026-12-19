# Canon — Which parts of this announcement still apply?

An old exam post can be right for one class and wrong for another. Canon checks each detail against confirmed updates and shows the message behind it, even when the time changes back.

**College / University Division · Solo project · Tech for Student & Community Life**

[Try Canon](https://canon-cosmo-2026.vercel.app/) · [Watch the captioned demo](https://canon-cosmo-2026.vercel.app/demo) · [Public code](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026) · [Evidence](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/blob/main/docs/evidence.md)

## Inspiration

Imagine a classmate forwards the original exam notice the night before the test. It says 2 p.m., Hall A, one A4 sheet. The TA has since changed the room for everyone. The teacher has moved just Section B to 4 p.m.

Is the repost wrong? It depends on who's reading it, and which words they trust.

This is a synthetic example. I chose it because a perfectly maintained pin already gives students the correct plan. I wanted to see whether someone starting from the forwarded message could also tell **which parts still apply and why**.

## What it does

Open the repost and switch sections. Press the time, room or materials to see who confirmed that detail, when they confirmed it and the exact wording they used.

Now try breaking it. In Teacher tools, change B to a time of your choice, confirm the preview and repost the original. Switch to A. Then restore B to 14:00. Both classes finally agree on the time, yet they have different evidence. The original notice still supports A. The new confirmation supports B.

A rumor leaves the schedule alone. Selecting a newer, unconfirmed teacher post shows a warning for that check. Two conflicting official sources can put just the affected field on hold until the course lead records a ruling. Canon cannot discover a message nobody has selected or recorded.

## How I built it

I scoped this solo project to one midterm, two sections and three fields. The Next.js sandbox and Discord connector share a TypeScript decision engine. Its smallest unit is one field for one section of one event. Each update records the prior decision it replaces. The server checks the writer’s role, source version and expected revision again before committing a transaction in PostgreSQL.

The web sandbox runs on synthetic data in the browser. The Discord implementation verifies signed requests, supports private replies, and checks a staff member's own original before saving. Staff can copy a summary and manually update the pin. Live Discord delivery and cross-account privacy still need verification.

## Challenges and lessons

Changing only 14:00 to 16:00 left two templates with 37 of 43 distinct character trigrams in common, about 86.05%. Treating them as the same announcement would erase the change that matters. Exact source versions and explicit confirmation decide what counts.

One test caught a subtler problem. A teacher authorized for both classes could expand a B-only announcement to A. Canon now checks the scope of the evidence as well as the teacher’s permission. [Reproduce the failure and fix](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/blob/main/docs/failures.md).

## What worked

All 24 arrival orders of four confirmed updates reached the same answers **and the same sources**. All six orders of the first three updates also preserved the ledger when students checked the repost. Those are automated tests on fixed examples.

The [student exercise](https://canon-cosmo-2026.vercel.app/study) gives both methods the same chat, search and accurate pin. It locks a 60-second plan before asking for the source in a separate 30-second step. The [maintainer exercise](https://canon-cosmo-2026.vercel.app/study/maintain) includes manual pin edits and rework.

**Student plan accuracy, source accuracy and verification time are unmeasured.** Setup and maintenance time are unmeasured too. No live class pilot has run. The video shows both workflows. It makes no claim of a measured student benefit.

## What's next

Check privacy with a second consenting lab user. Then run the [predefined comparison](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/blob/main/docs/protocol.md) with students and pin maintainers. A good pin might already be enough. If the added value is only quicker source checking, that is the part to keep.

## AI and credits

The written plan and sample scenarios preceded the event. I selected the scope and evaluation goal for this solo entry. During the build window, I used OpenAI Codex extensively for design review, implementation, testing, debugging, deployment, documentation and producing the demo. The English narration uses a synthetic Kokoro voice. The application itself makes no model calls. Local rules suggest fields, people can correct them and only authorized staff can confirm changes in the connector.

[Eventory](https://devpost.com/software/eventory-pnfrq1) describes event extraction from Discord. [CourseKnight](https://devpost.com/software/courseknight) brings Canvas updates into Discord. These are related projects, with no head-to-head testing. Canon’s focus is checking an existing repost, field by field. [Libraries, media and tool credits](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026#authorship-and-credits).

## Built with

TypeScript, Next.js, React, PostgreSQL, node-postgres, Discord API, discord.js, Vitest, fast-check, PGlite, Playwright, axe-core, Vercel.
