# What can a judge verify?

[Try Canon](https://canon-cosmo-2026.vercel.app/) · [2:40 walkthrough](https://canon-cosmo-2026.vercel.app/demo) · [Independent answer key](../tests/fixtures/expected.ts) · [Study protocol](protocol.md) · [Failures and fixes](failures.md)

**20 December 2026, UTC+8 · [build tested](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/tree/96213010d96d8055fa438710b94795a9fb53e690)**. All ten checks below passed with synthetic input. For each row, the last column describes an observed result of an automated check. Human outcomes and live Discord acceptance have separate status below.

## A short independent check

Start with the [same repost](https://canon-cosmo-2026.vercel.app/), switch to Section B, and open the time and the room. One came from the instructor, the other from the teaching assistant. In **Teacher tools**, try a time of your own and post the original again. Now restore 14:00. Can you find two different messages behind the same time?

![The same 14:00 repost checked for two sections](media/sections.png)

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
| `npm test` | 71/71 across eight files, using PGlite for the database tests. One property ran 250 generated cases with seed `20261220`. No failing generated input. |
| `npm run test:e2e` | [15/15](browser.json) on the local production build, on a fresh anonymous clone and on the public deployment. Includes a 375 px viewport, keyboard focus, two tabs, a network check during edits, axe scans, both study clocks, private export review and the video player. |
| `npm run offline` then `npm run test:offline` | [Offline check](../scripts/check-offline.mjs) at 390 and 1440 px with network access disabled. Changed B to 18:35, reposted, restored 14:00 and checked the two original sources. All five views, the 2:22 chapter and English captions worked without HTTP requests. |
| [Native PostgreSQL rerun](discord.md#local-verification) | 3/3, the same storage cases on a separate database engine. |
| `npm run test:transport` | Signed local HTTP interactions, 4 decisions in PostgreSQL, signature rejection, PING, private deferrals and restoration passed. [Full local timings](transport.json) |

The [browser report](browser.json) is from an unauthenticated production run. A new clone with no environment file also passed installation, type checking, tests and build. The transport sample was recorded at [7fd7727](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/tree/7fd7727e1a19a7fd47ad123154b1ca3f444a1d98). The subsequent changes concern study reporting, documentation and offline packaging.

The HTTP test starts a fresh production Next.js server on loopback. The home page is reachable before the first interaction. A fresh signing key and [simulated Discord REST](../tests/fixtures/discord-loopback.cjs) keep it isolated. Times below run from local POST initiation to initial response and to interception of the final edit. These are single-run observations, with no remote network or cloud cold start.

| Interaction | Initial response | Final edit |
|---|---:|---:|
| First on this local server | 78 ms | 138 ms |
| Three warm checks | 4 / 4 / 4 ms | 6 / 6 / 6 ms |
| Membership lookup delayed 3.2 s | 3 ms | 3,206 ms |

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
