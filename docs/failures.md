# What broke, and how to check the fixes

[Evidence](evidence.md) · [Try the sandbox](https://canon-cosmo-2026.vercel.app/) · [Test protocol](protocol.md)

## A teacher's question looked like a change

“Section B starts at 15:30?” used to trigger the same warning as a firm notice. The same problem appeared with a different date, a different time zone and tentative wording. A warning never published an update, but a misleading warning still gave the student a reason to doubt the plan.

The [pre-fix sample](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/tree/35e730a9d0186500dec29f337f7a95783fcef65a) includes the [36 fixed inputs](../tests/fixtures/notices.ts) and their expected alerts. To reproduce, use separate checkouts of that commit and [the fix](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/commit/91372096062c97f89126c28ae98adb15321f91eb). In each, run `npm ci` and then `node --import tsx scripts/notices.ts`. The first version exits with a failing status. Its JSON shows 25/36 exact results and 11 false alerts on 24 controls. After the fix the same rows gave 36/36 exact results, with 12/12 intended alerts and no false alerts on those 24 controls. Compare [each row](notices.json) or [rerun the current rules](https://canon-cosmo-2026.vercel.app/proof).

The [context checks](../src/extract/context.ts) now consider the exam date, time zone and wording. These are limited language rules. New phrasings can still be missed. The examples guided the fix, so the result measures regression coverage only.

## The original 36 cases missed an arrival-time error

A follow-up test used “Section B now meets in C309. Doors open at 15:30.” The old reader treated both the room and clock as corrections. In “B 班 1/16 15:30 考试。” the wrong exam date was missed. Four of five new test groups failed at [5f89034](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/commit/5f890349207a5dc2064d2a18b9536d561f8cae04). A further test showed that full-width digits could make an afternoon time look like a morning start.

[47ffe84](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/commit/47ffe845627351d365ee916899bbb495b7a22830) excludes logistics clocks, checks short dates in both orders, and withholds ambiguous 12-hour times. It keeps the original text offsets for quotes. Rerun `npx vitest run tests/logistics.test.ts` for [all six groups](../tests/logistics.test.ts) and `npx playwright test checks` for [the browser path](../tests/browser/checks.spec.ts). A start and a door time in one unclear clause could still be withheld together.

## A security check looked like an exam start

In [the previous build](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/commit/42723beb663b74641de71dc7f22123cd643f5bcb), “B 班 15:20 开始安检，考试时间不变。” suggested a move from 16:00 to 15:20. Conversely, “Section B: the exam starts at 15:45 and ends at 17:45.” lost the start because the same clause mentioned the end. The original guard also rejected a teacher's manual 15:45 after withholding both clocks.

[The fix](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/commit/fe6fe4f6aa31e263b809b948c42ce58109f205e3) evaluates each clock against nearby words. An explicit statement that the exam time is unchanged suppresses the suggestion. Unlabelled ranges and conflicting starts stay open for review. A teacher or course lead can verify a time independently and publish it with a manual label. The quote stays intact and the separate decision does not acquire a fabricated text highlight. The software cannot independently check what the teacher verified.

Run `npx vitest run tests/clock.test.ts tests/discord.test.ts` and, after building, `npx playwright test clock.spec.ts`. [Before and after](clock-cases.json) records four false alerts and two missed starts on the earlier code. All 16 now match the expected fields and values. Unseen wording can still defeat this rule-based parser.

## A manual edit could still show the draft’s old time

In Teacher tools, overwrite the sample time with 18:35 and open the preview. The earlier UI displayed the abandoned 15:30 suggestion as if it were a quote. The sample now preselects fields without inventing a quoted source. A full post that repeats the existing room and materials changes just the time. Both unchanged fields retain their decision IDs. The same [fix](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/commit/91372096062c97f89126c28ae98adb15321f91eb) includes [three browser checks](../tests/browser/checks.spec.ts), including a wrong-date guard.

## A valid room code got the wrong highlight

**Reproduce** with `🎓 Section B at １５:０５. Room B204`. In [c17875e](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/commit/c17875e9d99616082d125e107c20596c33728919), the room expression consumed the word “Room” before the more specific alphanumeric identifier. The displayed excerpt was `Room B204`. That extra word also made the extracted value different from `B204`.

**Fix** in [166ac8c](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/commit/166ac8c45b7772f6ea2e9397039eb74b3d6d52e9). Give the more specific pattern priority, find the captured token inside the original match and slice by its original UTF-16 positions. Numeric room names like `Room 305` retain their descriptor. The later clock reader also handles full-width digits and keeps their original positions.

**Regression** in [the core suite](../tests/core.test.ts) checks `text.slice(start, end) === "B204"`, including with the emoji prefix. Repeated or inconsistent times produce no time highlight. Run `npx vitest run tests/core.test.ts -t "exact spans"`. Passed.

## A timeout could take away the second question

**Reproduce** with the browser clock test from [6a18bc7](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/commit/6a18bc72e121ef5a5fe54cf68588b10306331e03). Start task X, let all 60 seconds expire, and look for the question asking for the teacher's post. Advancing the browser clock could skip this independent 30-second step.

**Impact**. A participant who timed out on the plan could lose the opportunity to find the source. That would bias the second outcome. The bug appeared during scripted testing before enrollment.

**Fix** in [3059ed3](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/commit/3059ed323b5acc77427a2a78a545ac30cf92be7a). Reset the elapsed counter when locking the plan and use the new step’s own start time. The [browser regression](../tests/browser/study.spec.ts) advances 61 seconds, checks the second question, checks again after 28 seconds and advances 3 more seconds to confirm the transition. Run `npx playwright test study -g "both timers"` against a fresh build. Passed.

## A B-only post could be selected for both sections

On the version before [20b4ca7](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/commit/20b4ca70bffb381c10c880293eb2caccfc979ede), previewing “Section B starts at 15:30.” with both A and B selected was accepted when the actor taught both. The permission check was correct. The missing check was the scope of the evidence. A teacher could accidentally apply a B-only change to A.

The shared preview now rejects an explicit section conflict. The same review uncovered reference sharing between a caller and the ledger, extra private metadata inside internal comparison objects, ambiguous exam matches, changed payloads on retries and a conflicting ID that could become valid again on a second replay. [Six focused regressions](../tests/boundaries.test.ts) failed before this change and passed after it. Run `npx vitest run tests/boundaries.test.ts`. The Discord and web renderers already restricted displayed links. This regression additionally removes inaccessible quotes and author identifiers from the comparison data itself.

## Keeping the same time hid a real ruling

A lead could be asked to confirm a change from 14:00 to 14:00. In the private rehearsal, the unresolved alternative was 15:00. Showing the current time twice obscured the choice even though the decision would close a dispute.

To reproduce the same ambiguity with the standalone fixture, choose **Conflicting notices**, flag the proposed 15:00 and preview a ruling that keeps 16:00. Before [eb71215](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/commit/eb712159eed9d8ae16ea644cd567f95255478c9a), the plain before-and-after values did not communicate the rejected option. Both the web and Discord previews now use the same review of the candidate values and label the lead’s choice. [Both browser outcomes](../tests/browser/sandbox.spec.ts) and [Discord fixtures](../tests/discord.test.ts) passed. The earlier real Discord run exercised keeping 14:00. The revised preview wording still needs a live repeat.

There was also a navigation gap. The old pin checker could say **New source** without showing the intervening time. [d796de4](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/commit/d796de42f2d235729a81adac29f735838adb57ee) lets the reader inspect the replacements directly in **Trace this change**. A [guided browser check](../tests/browser/challenge.spec.ts) follows 14:00 → 16:00 → 18:35 → 14:00 and checks the original sandbox again on exit.

## What remains open

No real class was involved. The tests cannot establish that a student finds the right source faster or that staff keep the ledger current. An unselected message can be missed. The [private Discord run](discord.md#live-checklist) used one account in multiple roles. A consenting observer still needs to check visibility independently.
