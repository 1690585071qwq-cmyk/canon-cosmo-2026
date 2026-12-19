# What can a judge verify?

[Try Canon](https://canon-cosmo-2026.vercel.app/) · [2:40 walkthrough](https://canon-cosmo-2026.vercel.app/demo) · [Run 66 checks](https://canon-cosmo-2026.vercel.app/proof) · [Related projects](related.md) · [Independent answer key](../tests/fixtures/expected.ts) · [Study protocol](protocol.md) · [Failures and fixes](failures.md)

**20 December 2026, UTC+8 · [build tested](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/tree/47ffe845627351d365ee916899bbb495b7a22830)**. All ten checks below passed with synthetic input. For each row, the last column describes an observed result of an automated check. Human outcomes and live Discord acceptance have separate status below.

## A short independent check

Start with the [same repost](https://canon-cosmo-2026.vercel.app/), switch to Section B, and open the time and the room. One came from the instructor, the other from the teaching assistant. In **Teacher tools**, try a time of your own and post the original again. Now restore 14:00. Can you find two different messages behind the same time?

![The same 14:00 repost checked for two sections](media/sections.png)

Open **Compare sections** and then **Check a saved pin**. The historical pin just before B’s move has five of six current answers while B is at 16:00. When the teacher restores 14:00 the same pin has six matching answers. B’s time needs a new reference. The pin checker replays stored decisions and compares the whole body, including date, both sections and citations. A copy does not establish who posted it or when. The [pin tests](../tests/pin.test.ts) include edited text, wrong dates, incomplete history, limited visibility and an open dispute.

## Results you can run in a browser

Open [Test the evidence](https://canon-cosmo-2026.vercel.app/proof) and press **Deliver D3**. Before it arrives, B’s time is withheld because the later D6 depends on D3. After it arrives, B’s current time is 14:00 from D6. Select any of the 30 delivery orders, then inspect **Notice checks**. **Run again** recomputes both groups locally. The JSON download includes the actual and expected results. These checks overlap with the automated suite. Do not add the totals together.

| Designed regression set | [Before](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/tree/35e730a9d0186500dec29f337f7a95783fcef65a) | [After](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/tree/47ffe845627351d365ee916899bbb495b7a22830) |
|---|---:|---:|
| Correct field and value warnings on 12 qualifying posts | 12/12 | 12/12 |
| False warnings on 24 controls | 11/24 | 0/24 |
| Exact matches across 36 notices | 25/36 | 36/36 |

[Inputs](../tests/fixtures/notices.ts) were fixed before the fix and used to develop it. [Per-case results](notices.json) include the expected, pre-fix and current warning fields. A control may still display a caution about an incompatible date. Here a false warning means a field was classified as a possible newer change. None of these tests measures accuracy on unseen messages. [Reproduction and limitations](failures.md).

Additional checks beyond the fixed 36 cases found that an arrival time could be mistaken for the exam start. The [logistics regressions](../tests/logistics.test.ts) cover short dates, entry and closing times, and full-width digits. **Doors open at 15:30** alone cannot change the exam start. The [browser test](../tests/browser/checks.spec.ts) also checks the original Chinese quote after confirmation. These six test groups are in the 95-test suite. They do not change the fixed comparison above.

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

The recorded run used Windows, Node 24.23.0, npm 11.21.3, PostgreSQL 18.7 and Edge 159.0.4402.55. [Per-test results](suite.json) retain names and statuses only. The [failure log](failures.md) links the earlier regressions.

| Command after `npm ci` | Result |
|---|---|
| `npm run typecheck` and `npm run build` | Passed |
| `npm test` | [95/95](suite.json) across 14 files, using PGlite for the database tests. One property ran 250 generated cases with seed `20261220`. No failing generated input. |
| `npm run test:e2e` | [26/26](browser.json) on the local production build, a fresh public clone and the live deployment. Includes 320–1366 px layouts, keyboard focus, two tabs, no-network checks during edits, axe scans, both study clocks, private export review, the video player, both comparison panels and a rerun of all 66 browser checks. |
| `npm run offline` then `npm run test:offline` | [Offline check](../scripts/check-offline.mjs) at 390 and 1440 px with network access disabled. Changed B to 18:35, reposted, restored 14:00 and checked the two original sources. All six views, the 2:22 chapter and English captions worked without HTTP requests. |
| [Native PostgreSQL rerun](discord.md#local-verification) | 3/3, the same storage cases on a separate database engine. |
| `npm run test:transport` | 21 local interactions plus signature rejection and PING. Four decisions persisted in PostgreSQL. Private deferrals, restoration and three saved-pin checks passed. [Full local timings](transport.json) |

The anonymous [browser report](browser.json) and independent clone used [47ffe84](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/tree/47ffe845627351d365ee916899bbb495b7a22830). The clean clone had no environment file. It passed installation, type checking, tests, a production build and both offline checks. The deployment was a direct upload. The 49 input files were compared with the public revision by content digest.

The HTTP test starts a fresh production Next.js server on loopback. The home page is reachable before the first interaction. A fresh signing key and [simulated Discord REST](../tests/fixtures/discord-loopback.cjs) keep it isolated. Times below run from local POST initiation to initial response and to interception of the final edit. These are single-run observations, with no remote network or cloud cold start.

| Interaction | Initial response | Final edit |
|---|---:|---:|
| First on this local server | 82 ms | 187 ms |
| Three warm checks | 4 / 5 / 4 ms | 7 / 8 / 6 ms |
| Membership lookup delayed 3.2 s | 6 ms | 3,219 ms |
| Pin before return, after return, edited copy | 4 / 5 / 5 ms | 7 / 8 / 8 ms |

**Live Discord** remains unverified. No two-person privacy observation, live command recording, on-platform latency or authorized class write is claimed. The [setup and acceptance checklist](discord.md) separates these tasks. The public site has no course credentials.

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
