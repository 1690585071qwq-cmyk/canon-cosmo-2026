# Same chat, same accurate pin

**Protocol lab-1 · 20 December 2026 (UTC+8) · before recruitment.** The English browser exercise uses synthetic messages. No students, maintainers or pilots are counted in the engineering tests. [Results](evidence.md) · [Failures](failures.md)

**Pre-enrollment clarification · 20 December 2026.** A reported technical interruption is counted separately from a timer expiry. An interrupted plan was never submitted and gets no credit. An interruption during source selection preserves the locked plan. Neither can remove an already started task from its denominator. The tasks, answers, times and allocation are unchanged.

## Student crossover

Recruit 6–8 university students who have not seen the tasks. Seek people who use class pins. An uninvolved classmate must review the pin before the first session. Run one or two unrelated practice sessions, then freeze the version and record changes separately. Do not change the pin in response to a tie. Use one device, browser, screen size, network and language throughout a round. Note them privately. Limit conclusions to this interface.

1. Agree on consent, withdrawal, data custodian and deletion date. No names, IDs, recordings or private chats. Assign a random one-time code. Run `npm run study -- allocate 8` once for the planned number of participants, archive the order privately and assign in recruitment order. Block sizes differ by at most one. Do not reassign anyone based on tool use.
2. Open [Study lab](../src/app/study/page.tsx) at `/study`. P uses the pin condition for X and the additional Canon option for Y. C does the reverse. Everyone does X then Y. Give equal practice time on the unrelated economics task. Demonstrate search, pin, index, the extra button and opening a post. Practice answers are discarded.
3. Start each task with a forwarded message at the bottom of 24 posts. The 20 background messages, four key posts, search, pin, links and visibility match across conditions. Canon starts closed with neither section selected. Reading only the pin is allowed.
4. At render, start 60 seconds. Enter the time, room and materials. Lock on submission or expiry. After locking, keep the page and open a fresh 30-second question on identifying the teacher post that proves the time. Selecting that post requires opening it. Everyone gets the second question. No feedback before both tasks are over.
5. Ask which step was least certain. Save each authorized JSON locally under `private/`. Keep a separate, controlled facilitator log of starts, technical problems and any missing export. Remove withdrawn records. If a crash prevents export, retain the start in the denominator and reconcile the interrupted step in the private log before reporting. Obtain separate consent for verbatim quotes.

## Locked materials and answer key

| Post | X · Database practical, section B | Y · Physics practical, section A |
|---|---|---|
| 1 · Teacher | Tuesday at 13:00 in Room 201. Bring your student ID. | Wednesday at 09:00 in Lab 1. Bring your lab notebook. |
| 2 · TA | Both sections now meet in Room 305. | Both sections now meet in Lab 3. |
| 3 · Teacher | Section B only. Start at 15:00. | Section B only. Start at 11:00. |
| 4 · Student | Forward of 1 | Forward of 1 |
| Pin with links 1–3 | Tuesday · A 13:00 · B 15:00 · Both in Room 305 · student ID | Wednesday · A 09:00 · B 11:00 · Both in Lab 3 · lab notebook |
| Key | 15:00 · Room 305 · student ID · post 3 | 09:00 · Lab 3 · lab notebook · post 1 |

[Exact messages, normalization and accepted aliases](../src/study/tasks.ts) cover leading zeroes, capitalization, spacing, room numbers and listed English or Chinese equivalents. Record any other reasonable answer separately for sensitivity analysis. Never silently change the key.

## Counting

Use [Review local exports](https://canon-cosmo-2026.vercel.app/study/review) to review all authorized files in the browser, or run `npm run study -- report private/a.json private/b.json` offline. Select one round at a time. The two routes use [the same validation and aggregation](../src/study/reports.ts). They reject duplicate codes, inconsistent assignments and invalid timers. A file cannot establish recruitment or consent. Reconcile against the start log. Keep the downloaded summary private because it includes individual maintenance measurements. Publish only approved aggregates.

- All started tasks form both denominators. All three answers must be correct and submitted before expiry for a correct plan. Count wrong and blank separately per field, including unfinished inputs, and count timeouts separately. These columns can overlap.
- Verification success is a timely selection of the correct source, independent of the plan. Show raw counts, success-only median seconds and successful sample sizes for both phases. A null median means no successful sample. No results means unmeasured.
- Report pooled and per-task rows, actual tool use, interruptions and the four paired plan counts. Keep incomplete pairs separate. Inspect direction reversals by task and order. The fixed X/Y order confounds task difficulty with practice. Two attempts from one person are dependent. No inference about campus-wide performance or missed exams.

## Maintainer exercise · maint-1

Use `/study/maintain` after equivalent practice in both methods. Seek 1–2 teachers, teaching assistants or frequent pin maintainers. Identify student proxies explicitly. Use synthetic teacher authority. Obtain separate permissions for any actual Discord test. Record setup seconds separately for installation, course roles, initial values and the first pin. Blank means unmeasured.

| Case | Starting record #0 | Post #1 | Post #2 | Post #3 |
|---|---|---|---|---|
| U · Lecture | Both 10:00, East 201, campus card | Both East 302 | B 11:00 | B 10:00 with new citation |
| V · Training | Both 14:00, West 101, notebook | Both West 203 | A 15:00 | A 14:00 with new citation |

One maintainer gets randomized method order. For two, the first does U pin-only then V with Canon, the second U with Canon then V pin-only. Log order and case. Each step starts with a known correct pin and a single correction. Start timing on simulated send. Update the same pin including all fields and post references. In the Canon condition, preview the affected fields, confirm, copy and paste manually. Review both sections and sources. A declaration must pass the identical pin check. Correct errors without stopping the timer. At 180 s retain a failure, restore a standard baseline for the next step. The browser uses a constrained pin format, so observe any equivalent wording separately. Facilitator records help, edits, errors and rework.

Report per person, setup, each elapsed time, totals, first and final correctness and any failure. Only with all six complete compute extra seconds as Canon total minus pin total, then divide by three. Ask which approach they would choose again and which step they would remove. Stated preference is distinct from reuse. Do not pool setup, assisted sessions, or browser and Discord measurements.

## First-use walkthrough · W1

[Participant entry](https://canon-cosmo-2026.vercel.app/try) · [Fixed scenario](../src/app/try/session.ts) · [Automated checks](../tests/browser/first-use.spec.ts). This optional, untimed walkthrough is separate from lab-1 and maint-1. The invitation is intended for a classmate who has never seen the solution or demo and did not develop the project. Send only the entry link, with no screenshots, answer key or hints. Use a different person for the formal student comparison.

The task asks whether to forward an existing pin, what time and notice each section should rely on, and what needs changing. The instructions are in Chinese and the original course messages and evidence panels are in English. The page starts with the archived D2 pin. The ledger includes the subsequent D3 update and D6 restoration. Participants may inspect the real history and saved-pin tools. There is no correctness feedback.

Before receiving any results, use these criteria. Both times should be 14:00. The evidence for A is M1/D1 and for B it is M6/D6. Equivalent wording can identify a notice. Look for an explanation that only the B time reference is stale, even though the time itself is right. Record each criterion separately. The first response must stand. Distinguish self-reported independent and assisted answers, uncertainty and interruptions. Tool openings do not prove understanding. Seconds from start to preview include reading, writing and pauses.

Participation is voluntary. Agree on a deletion date and withdrawal route before receiving a receipt. The app holds answers in memory and shows the participant exactly what they can choose to copy. The recipient of a private message may know the sender. Avoid personal details and store no chat history. Keep receipts private. Public anonymous counts require the optional permission. Never publish free text from this exercise. A copied receipt alone cannot verify identity, eligibility or independence. Report only returns actually received, and keep them separate from automated checks and the timed study.

## Optional pilot

No live pilot without written permission and verification of the access, dispute, failure and privacy gates in [Discord setup](discord.md). Define low-risk meeting, responsible person, channels, dates, daily review time, retention and exit before starting. Keep the original channel authoritative. Never invent changes. Independently log each natural official correction before checking Canon. Count a post covering two sections once. Compare at the first agreed review after that post. Record omissions, corrections, prompts, final review, actual days and voluntary repeat use. Immediately address unsafe differences. Report full, partial/wrong and missed counts summing to evaluable changes, plus unevaluable events and reasons. If no changes occurred, synchronization performance cannot be estimated.
