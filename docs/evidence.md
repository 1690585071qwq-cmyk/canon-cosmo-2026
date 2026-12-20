# What can a judge verify?

[Try Canon](https://canon-cosmo-2026.vercel.app/) · [2:40 walkthrough](https://canon-cosmo-2026.vercel.app/demo) · [Discord test](https://canon-cosmo-2026.vercel.app/lab) · [Run 66 checks](https://canon-cosmo-2026.vercel.app/proof) · [Related projects](related.md) · [Independent answer key](../tests/fixtures/expected.ts) · [Study protocol](protocol.md) · [Failures and fixes](failures.md)

**20 December 2026, UTC+8 · [build tested](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/tree/fe6fe4f6aa31e263b809b948c42ce58109f205e3)**. All ten checks below passed with synthetic input. For each row, the last column describes an observed result of an automated check. Human outcomes and live Discord acceptance have separate status below.

## A short independent check

Choose **Quick guide → Start guided round** to practice in a separate copy. The [round test](../tests/browser/challenge.spec.ts) checks that tracing a different version cannot complete the exercise and that exiting preserves your earlier changes.

Start with the [same repost](https://canon-cosmo-2026.vercel.app/), switch to Section B, and open the time and the room. One came from the instructor, the other from the teaching assistant. In **Teacher tools**, try a time of your own and post the original again. Now restore 14:00. Can you find two different messages behind the same time?

![The same 14:00 repost checked for two sections](media/sections.png)

Open **Compare sections** and then **Check a saved pin**. The historical pin just before B’s move has five of six current answers while B is at 16:00. When the teacher restores 14:00 the same pin has six matching answers. B’s time needs a new reference. The pin checker replays stored decisions and compares the whole body, including date, both sections and citations. A copy does not establish who posted it or when. The [pin tests](../tests/pin.test.ts) include edited text, wrong dates, incomplete history, limited visibility and an open dispute.

## Results you can run in a browser

Open [Test the evidence](https://canon-cosmo-2026.vercel.app/proof) and press **Deliver D3**. Before it arrives, B’s time is withheld because the later D6 depends on D3. After it arrives, B’s current time is 14:00 from D6. Select any of the 30 delivery orders, then inspect **Notice checks**. **Run again** recomputes both groups locally. The JSON download includes the actual and expected results. These checks overlap with the automated suite. Do not add the totals together.

| Designed regression set | [Before](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/tree/35e730a9d0186500dec29f337f7a95783fcef65a) | [After](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/tree/fe6fe4f6aa31e263b809b948c42ce58109f205e3) |
|---|---:|---:|
| Correct field and value warnings on 12 qualifying posts | 12/12 | 12/12 |
| False warnings on 24 controls | 11/24 | 0/24 |
| Exact matches across 36 notices | 25/36 | 36/36 |

[Inputs](../tests/fixtures/notices.ts) were fixed before the fix and used to develop it. [Per-case results](notices.json) include the expected, pre-fix and current warning fields. A control may still display a caution about an incompatible date. Here a false warning means a field was classified as a possible newer change. None of these tests measures accuracy on unseen messages. [Reproduction and limitations](failures.md).

Additional checks beyond the fixed 36 cases found that an arrival time could be mistaken for the exam start. The [logistics regressions](../tests/logistics.test.ts) cover short dates, entry and closing times, and full-width digits. **Doors open at 15:30** alone cannot change the exam start. The [browser test](../tests/browser/checks.spec.ts) also checks the original Chinese quote after confirmation. The [current test list](suite.json) includes those six groups. The fixed comparison above still uses exactly the same 36 cases.

## Which time starts the exam?

Paste each line separately in **Teacher tools**. Use the example course with B at 16:00.

| Synthetic notice | Expected in the editor |
|---|---|
| B 班 15:20 开始安检，考试时间不变。教室改到 C408。 | Time stays blank and unchecked. The room alone changes to C408. |
| Section B: the exam starts at 15:45 and ends at 17:45. | Preview offers 15:45. Opening the saved time highlights only the start. |
| Section B: doors open at 15:20. | No suggested start. If the teacher verifies 15:35 separately, enter it, tick the verification box, preview and confirm. The history labels the time as manual. |

The [second regression set](../tests/fixtures/clock-cases.ts) was designed after the first fix. Each case begins from D3. The check compares all proposed changes in Section B with the expected fields **and** values. A read cannot publish a correction.

| Follow-up cases | [Previous build](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/tree/42723beb663b74641de71dc7f22123cd643f5bcb) | [New build](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/tree/fe6fe4f6aa31e263b809b948c42ce58109f205e3) |
|---|---:|---:|
| Correct alerts on qualifying notices | 6/8 | 8/8 |
| False alerts on controls | 4/8 | 0/8 |
| Exact matches | 10/16 | 16/16 |

[Inspect every result](clock-cases.json) · [Run the logic tests](../tests/clock.test.ts) · [Run the browser checks](../tests/browser/clock.spec.ts). These examples informed development. Another 41 wordings exercise context in one grouped test. Neither set measures performance on unfamiliar announcements or student outcomes. The [interactive page](https://canon-cosmo-2026.vercel.app/proof) retains its original 36 examples and 30 order checks.

## Acceptance record

[Source posts and authorized actors](../src/demo/scenario.ts) · [T1–T10 tests](../tests/core.test.ts) · [Browser actions](../tests/browser/sandbox.spec.ts) · [PostgreSQL transactions](../tests/store.test.ts) · [Discord command fixtures](../tests/discord.test.ts)

| Case | Input and action | Expected behavior | Observed |
|---|---|---|---|
| T1 | A teacher confirms the same template at 14:00, 15:00 and 16:00. | Keep the third confirmation despite high similarity. | **Pass**. The third post owns 16:00. The first and third share 37 of 43 distinct trigrams. |
| T2 | From empty, confirm M1 for both, M2 as TA and M3 as teacher. | Room changes for both, time only for B. | **Pass**. A 14:00, B 16:00. Both B204 from M2 and one A4 sheet from M1. |
| T3 | Check the verified M4 forward for both sections. | Only A’s room is stale. B’s time and room are stale. | **Pass**. The materials still match. A deep copy of the ledger equals the post-query state. |
| T4 | Check M4 and a 17:00 rumor, then publish M6. | No student writes. Restoring 14:00 needs a new source. | **Pass**. B stayed at 16:00 until M6. Afterward A cites M1, B cites M6. |
| T5 | TA selects time and room. Student, administrator and revoked actor attempt writes. | Only the permitted room update can proceed. | **Pass**. Mixed preview rejected. Deselecting time let the TA update only B’s room. Other attempts were denied. |
| T6 | In **Conflicting notices**, flag S1 against D3. Separately resolve to 15:00 or keep 16:00. | Only B’s time goes on hold. Either ruling closes the dispute. | **Pass**. Both button paths recorded a fresh ruling. Duplicate S1 could not reopen the case. The pin withheld the disputed time. |
| T7 | Retry an operation, edit an original, race two writers, then introduce another dispute during a ruling. | One write per operation. Edited text is a candidate. A stale preview must be refreshed. | **Pass**. One racing writer committed. No partial update, spurious dispute or stale ruling was accepted. |
| T8a | Deliver D1, D2, D3 and D6 in every order, checking each prefix. | Delay dependent revisions. Both times end at 14:00 with different owners. | **24/24**. A D1/M1, B D6/M6. A second check of M4 says B was reconfirmed. |
| T8b | Deliver D1, D2 and D3 in every order. Check M4 twice, once per section. | End in T3, unaffected by the two reads. | **6/6**. A 14:00 D1/M1, B 16:00 D3/M3. Both checks preserved the ledger. |
| T9 | In a fresh copy compare the old forward, teacher N1 and an unverified retelling. Then confirm N1. | Warn only when the newer source is selected and verified. | **Pass**. 16:00 remained last confirmed until the teacher chose 15:30. A, both rooms and materials stayed unchanged. |
| T10 | Compare summaries at M3, M6 and hold. Inject a failed save after insertion and attempt a stale save. | Keep references per section. No success summary on failure. | **Pass**. Holds showed no definite time, the transaction rolled back and the browser offered no new pin. A retry succeeded. |

For both T8 groups, the six final fields also matched status, revision, decision ID, source ID and value, with no open disputes. Both rooms cite D2/M2 and both A4 rules cite D1/M1. The 24 permutations are **arrival orders**. The dependency graph permits just three sequential application orders, with D1 preceding D2 and D3, and D3 preceding D6. M4 is a read. These are bounded checks.

## Reproduction

The recorded run used Windows, Node 24.23.0, npm 11.21.3, PostgreSQL 18.7 and Edge 159.0.4402.72. [Per-test results](suite.json) retain names and statuses only. The [failure log](failures.md) links the earlier regressions.

| Command after `npm ci` | Result |
|---|---|
| `npm run typecheck` and `npm run build` | Passed |
| `npm test` | [141/141](suite.json) across 17 files, using PGlite for the database tests. One property ran 250 generated cases with seed `20261220`. No failing generated input. |
| `npm run test:e2e` | [35/35](browser.json) on a clean local build, a fresh public clone and the live deployment. Covers both automatic and manual exam starts. Includes 320–1440 px layouts, keyboard focus, two tabs, no-network checks during edits, axe scans, both study clocks, private export review, the guided round, both video players, the Discord receipt download, both comparison panels and a rerun of all 66 browser checks. |
| `npm run offline` then `npm run test:offline` | [Offline check](../scripts/check-offline.mjs) at 390 and 1440 px with network access disabled. Changed B to 18:35, reposted, restored 14:00 and checked the two original sources. All seven views, the practice copy, both videos, the 2:22 chapter and all 32 English captions worked without HTTP requests. |
| [Native PostgreSQL rerun](discord.md#local-verification) | 3/3, the same storage cases on a separate database engine. |
| `npm run test:transport` | 29 local interactions plus signature rejection and PING. Six decisions persisted in PostgreSQL. Private deferrals, restoration, three saved-pin checks, a dual-time notice and rereading a manual start passed. [Full local timings](transport.json) |

The anonymous [browser report](browser.json) and independent clone used [fe6fe4f](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/tree/fe6fe4f6aa31e263b809b948c42ce58109f205e3). Only the example configuration was present in the clean clone. It passed installation, type checking, tests, a production build and both offline checks. The deployment was a direct upload. All 65 source file digests matched the public revision. All seven pages opened anonymously. Both MP4s returned the requested byte range, and all 12 media files matched Git. The public Discord endpoint returned 503 with the expected disabled message.

The HTTP test starts a fresh production Next.js server on loopback. The home page is reachable before the first interaction. A fresh signing key and [simulated Discord REST](../tests/fixtures/discord-loopback.cjs) keep it isolated. Times below run from local POST initiation to initial response and to interception of the final edit. These are single-run observations, with no remote network or cloud cold start.

| Interaction | Initial response | Final edit |
|---|---:|---:|
| First on this local server | 65 ms | 214 ms |
| Three warm checks | 4 / 3 / 3 ms | 6 / 6 / 5 ms |
| Membership lookup delayed 3.2 s | 4 ms | 3,216 ms |
| Pin before return, after return, edited copy | 3 / 3 / 3 ms | 5 / 5 / 5 ms |
| Read a saved manual start | 3 ms | 5 ms |

## A real Discord run

[Step through eight screenshots](https://canon-cosmo-2026.vercel.app/lab) · [Redacted receipts](../src/demo/lab-results.json) · [Setup and repeat instructions](discord.md#live-checklist)

**This earlier run predates the exam-start fix.** The new Discord inputs were exercised against simulated REST and local PostgreSQL only.

A single tester changed roles in an isolated Discord server with synthetic posts and a real PostgreSQL ledger. The app used a local Gateway. The public sandbox has its own state and no course credentials. The screenshots and silent clip are crops of that test. The menu language follows the Discord client. Only the example notices and app replies are in English.

| What to look for | Receipts (run.step) | What happened |
|---|---|---|
| Authority | 3.1–3.11 | Server ownership alone did not allow a student to publish. A teacher saved the original. A repeated click created no duplicate. A TA could change the room but could not include the time. |
| Two reviews race | 3.12–3.17 | Two previews for the same B time named the same prior version. Confirming the first invalidated the other. One time change was saved. |
| One forward | 3.18–3.19, 5.1 | A kept 14:00. B changed to 16:00. Both moved to B204. Blue links in the private reply led to different originals for time and room. |
| Restore only B | 5.4–5.10 | The selected new teacher notice was unconfirmed until reviewed. Saving it moved B back to 14:00. The older pinned summary still gave 16:00. Its match count fell to 5 of 6. A cited Ref 1 and B cited Ref 4. |
| Hold and ruling | 5.12–5.19 | A staff flag challenged 14:00 with 15:00. Losing the teacher role disabled a previously issued pin button. Only B’s time was held. The lead kept 14:00 and created Ref 6. |
| Same pin after restart | 6.1, 7.1 | Before the manual edit all six values matched but Ref 4 was obsolete. After the edit the same pinned message matched all six values and all six references. |
| Recheck | 8.1–8.4 | One forward followed by B → A → B. The two time links still identified the teacher and the lead separately. The tester opened the lead’s decision and the TA’s room source. |

![Three checks on the same pinned message with synthetic notices in a private server](media/discord.png)

**Two histories.** In the web example D6 is the teacher’s restoration. In this Discord run Ref 4 restores the time, Ref 5 opens the dispute and Ref 6 is the lead’s ruling. The live dispute used 14:00 against 15:00. Both 16:00 versus 15:00 outcomes in T6 above are automated scenarios. The improved ruling labels were tested in the browser and connector fixtures after the live run.

### Timing and visibility

The local Gateway measured from receiving a packet to Discord’s acknowledgement, then to the API response for the edited message. The 51 interactions included retries and denials. Eight were immediate forms and 43 were deferred messages. Only six decisions were committed. The [receipt calculations](../src/demo/lab.ts) use medians and a nearest-rank 95th percentile.

| Group | Observed |
|---|---|
| Initial responses | 51/51 below 3 s. Median 709 ms, maximum 988 ms. |
| Final replies without added delay | 41 replies. Median 1,487 ms, p95 2,289 ms. |
| 3,500 ms injected pause | Initial 921 and 940 ms, final 5,223 and 5,402 ms. The latter followed a 340 s gap. |
| Ephemeral delivery | 43/43 carried the private flag at both stages and matched the intended content. |
| Channel comparison | In 9/9 checks the ordinary channel API could retrieve the selected message but returned unknown message for the private reply. Probes followed delivery and are excluded from timing. |

This run excludes client rendering and hosting cold starts. There was no second observer, classroom pilot or independent latency sample. A channel lookup cannot establish what another person can see. The test program exports timing observations without an independent Discord attestation.

## What does the extra check cost?

[Offline route audit](../scripts/audit-paths.mjs) · [Every scripted path](paths.json) · [Human study plan](protocol.md)

Run `npm run offline` followed by `node scripts/audit-paths.mjs`. This is a disconnected browser with the published answer key. It checks the two assignment orders against independently written expectations. The test intercepts copy operations in memory and discards practice data. No times or participant results are exported.

| Task | Accurate pin | Same interface with Canon available |
|---|---|---|
| X · Find the source for B’s 15:00 | Accurate pin → Post 3 | Check repost → B → Post 3 |
| Y · Find the source for A’s 09:00 | Accurate pin → Post 1 | Check repost → A → Post 1 |
| U and V · Each set of three corrections | Four changed values and four changed references across the two-section pins. | The same changes appeared in all three summaries. Each required Preview, Confirm and Copy before pasting. |

**The pin route won on button count.** With the correct post already known it took two activations versus three to reach it. Both routes also included entering the plan, locking it and submitting the source. The pin listed three numbered links. Canon placed the relevant one next to the time. Whether that reduces search or mistakes for a student is open.

**Staff trade-off.** In each three-update set, the first correction changes two room entries, the second changes one start and the third restores that start with a fresh citation. All six generated summaries across both sets matched the independent expected text. That adds nine button activations per set and still requires pasting, updating and reviewing a pin. The scripted fill does not model typing, reading, setup, errors or recovery. Counts describe one route through the browser exercise. No time savings can be inferred.

## Same chat, same accurate pin

**Walkthrough only. No participants have been enrolled.** The two paths at 1:52 in the video illustrate the method. Scripted attempts are excluded. See [locked questions, allocation and denominators](protocol.md).

| Student outcome | Chat + accurate pin | Same chat + pin + Canon |
|---|---|---|
| Correct plans within 60 s / started | Unmeasured | Unmeasured |
| Correct time sources within 30 s / started | Unmeasured | Unmeasured |
| Median verification seconds among successes | Unmeasured | Unmeasured |

There are no X/Y breakdowns, paired outcomes, observed field errors, timeouts or success-only plan times yet. Both methods let students use the same correct pin. The second step measures **additional** time after the plan is locked.

**Maintainers** have not timed either set of three corrections. Initial setup, manual pin edits, first-attempt correctness, extra seconds, help and rework remain unmeasured. [Practice interface](https://canon-cosmo-2026.vercel.app/study/maintain).

**Pilot** has not started. There are no authorized observations of natural corrections, omissions, reminders or voluntary reuse. Canon cannot discover a notice that nobody selects or records. No claim is made about time saved, accuracy gains or missed exams.
