# What broke, and how to check the fixes

[Evidence](evidence.md) · [Try the sandbox](https://canon-cosmo-2026.vercel.app/) · [Test protocol](protocol.md)

## A valid room code got the wrong highlight

**Reproduce** with `🎓 Section B at １５:０５. Room B204`. In [c17875e](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/commit/c17875e9d99616082d125e107c20596c33728919), the room expression consumed the word “Room” before the more specific alphanumeric identifier. The displayed excerpt was `Room B204`. That extra word also made the extracted value different from `B204`.

**Fix** in [166ac8c](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/commit/166ac8c45b7772f6ea2e9397039eb74b3d6d52e9). Give the more specific pattern priority, find the captured token inside the original match and slice by its original UTF-16 positions. Numeric room names like `Room 305` retain their descriptor. Full-width digits in the time here still require manual input.

**Regression** in [the core suite](../tests/core.test.ts) checks `text.slice(start, end) === "B204"`, including with the emoji prefix. Repeated or inconsistent times produce no time highlight. Run `npx vitest run tests/core.test.ts -t "exact spans"`. Passed.

## A timeout could take away the second question

**Reproduce** with the browser clock test from [6a18bc7](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/commit/6a18bc72e121ef5a5fe54cf68588b10306331e03). Start task X, let all 60 seconds expire, and look for the question asking for the teacher's post. Advancing the browser clock could skip this independent 30-second step.

**Impact**. A participant who timed out on the plan could lose the opportunity to find the source. That would bias the second outcome. The bug appeared during scripted testing before enrollment.

**Fix** in [3059ed3](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/commit/3059ed323b5acc77427a2a78a545ac30cf92be7a). Reset the elapsed counter when locking the plan and use the new step’s own start time. The [browser regression](../tests/browser/study.spec.ts) advances 61 seconds, checks the second question, checks again after 28 seconds and advances 3 more seconds to confirm the transition. Run `npx playwright test study -g "both timers"` against a fresh build. Passed.

## A B-only post could be selected for both sections

On the version before [20b4ca7](https://github.com/1690585071qwq-cmyk/canon-cosmo-2026/commit/20b4ca70bffb381c10c880293eb2caccfc979ede), previewing “Section B starts at 15:30.” with both A and B selected was accepted when the actor taught both. The permission check was correct. The missing check was the scope of the evidence. A teacher could accidentally apply a B-only change to A.

The shared preview now rejects an explicit section conflict. The same review uncovered reference sharing between a caller and the ledger, extra private metadata inside internal comparison objects, ambiguous exam matches, changed payloads on retries and a conflicting ID that could become valid again on a second replay. [Six focused regressions](../tests/boundaries.test.ts) failed before this change and passed after it. Run `npx vitest run tests/boundaries.test.ts`. The Discord and web renderers already restricted displayed links. This regression additionally removes inaccessible quotes and author identifiers from the comparison data itself.

## What remains open

No real class was involved. The tests cannot establish that a student finds the right source faster or that staff keep the ledger current. An unselected message can be missed. The [live interaction checks](discord.md#live-checklist) require an installed app and a separate consenting observer for the private-response test.
