# Canon · Class Repost Check

**[Try the sandbox](https://canon-cosmo-2026.vercel.app/)**　·　[Watch 2:40](https://canon-cosmo-2026.vercel.app/demo)　·　[Discord test](https://canon-cosmo-2026.vercel.app/lab)　·　[Run 66 checks](https://canon-cosmo-2026.vercel.app/proof)　·　[Evidence](docs/evidence.md)　·　[Related work](docs/related.md)

A classmate just reposted the original exam notice. Section A can trust the time. Section B would arrive two hours early. **Both would go to the wrong room.** Canon checks the time, room and materials independently and links each detail to the person and post that confirmed it.

![Two views of the same repost. A keeps 14:00, B changes to 16:00, both change Hall A to B204 and keep one A4 sheet.](docs/media/sections.png)

## The one-minute challenge

Choose **Quick guide → Start guided round** to get one prompt at a time. Try a different time, then follow the old pin back to the source. Exiting the round restores your previous work. To explore freely, try these steps.

1. Switch to **Section B**. Open **16:00** and **B204**. Which change came from the TA? Press Escape to return to the field.
2. Choose **Check a message**. Paste `听说 B 班 17:00 考` or try the built-in rumor, then **Check only**. The last confirmation stays at 16:00.
3. In **Teacher tools**, choose a different B time, such as 15:30. Preview the one change and confirm. A is still at 14:00.
4. **Repost original**. Does the old time win? Choose **Teacher tools → Restore 14:00 for B** and confirm. Open **Compare sections**. A still cites the first notice. B cites the new confirmation.
5. **Check a saved pin**. Try the snapshot from before B changed. **All six answers are correct. One reference is out of date.** Choose **Trace this change** to see the earlier time and the new confirmation. Select a different snapshot or paste a two-section copy. Changing one character in the body should prevent a match.
6. **Reset**. Try **Missed update** and **Conflicting notices** in separate copies. A newer unrecorded post can trigger a warning. A formal dispute puts just one field on hold.

The [public demo](https://canon-cosmo-2026.vercel.app/) is a synthetic CS101 midterm in UTC+8. No login, Discord invitation, database or model key. Your entries and simulated changes live in this tab’s memory until reset or reload. Please use synthetic text. The site never scans a chat. An unselected correction can be missed.

![Opening a field reveals its original wording, role and confirmation time](docs/media/evidence.png)

### Try a notice with two times

In **Teacher tools**, paste `Section B: the exam starts at 15:45 and ends at 17:45.` Only **15:45** should appear as the start. Replace it with `B 班 15:20 开始安检，考试时间不变。` The time box stays empty. A teacher who checks the start independently can still enter it and confirm a manual decision. [Compare the 16 follow-up cases](docs/evidence.md#which-time-starts-the-exam).

## Why keep the pin?

An accurate pin gives students a good answer. Canon adds a way to audit a repost **where the disagreement appears**. A teacher can review just the changed fields, then copy a summary for the pin. A person still needs to review and paste that snapshot. We have not measured whether the added step is worth it yet.

![Before and after a correction. Six matching answers, one changed citation for B’s time.](docs/media/audit.png)

In the [private Discord test](https://canon-cosmo-2026.vercel.app/lab), one tester switched roles in a channel with synthetic announcements. The test went one step further. A course lead settled a dispute by keeping 14:00. The pinned time was right but the supporting teacher reference was obsolete. After a manual edit, the same pin matched all six values and all six sources. Follow [the eight steps and 51 redacted receipts](https://canon-cosmo-2026.vercel.app/lab) without joining Discord.

![One pin in a real Discord test. One time is wrong, then only its source is out of date, then all six sources agree after a manual edit.](docs/media/discord.png)

See the [comparison with twelve public projects](docs/related.md). Field-level evidence, event revisions and course notifications each have precedents. The challenge here is to check the same old post across two sections after a value returns to its original wording.

- [Student exercise](https://canon-cosmo-2026.vercel.app/study) compares identical chat, search and accurate pins. Students lock a plan first, then find its source on a separate timer.
- [Maintainer exercise](https://canon-cosmo-2026.vercel.app/study/maintain) counts manual pin edits, corrections and rework.
- [Review local exports](https://canon-cosmo-2026.vercel.app/study/review) validates a round and computes paired outcomes, source success and maintenance costs in the browser. Keep exported files private.
- [Scripted comparison](docs/evidence.md#what-does-the-extra-check-cost) shows a cost of the extra step. When the correct post was known, the pin took two button presses to reach it and Canon took three. Canon placed the relevant link beside the time. Run `node scripts/audit-paths.mjs` after building the offline copy.
- [Protocol](docs/protocol.md) and [evidence](docs/evidence.md) keep planned research separate from engineering results. No human study or live classroom pilot has run.

## Run locally

Tested with Node 24.23.0 and npm 11.21.3. The lockfile is included. No environment file is needed for the web demo.

```sh
git clone https://github.com/1690585071qwq-cmyk/canon-cosmo-2026.git
cd canon-cosmo-2026
npm ci
npm run typecheck
npm test
npm run build
npm run start -- -p 3188 -H 127.0.0.1
```

Open [localhost:3188](http://127.0.0.1:3188). For development use `npm run dev`. With a production build, `npm run test:e2e` reuses a local server on port 3188 or starts one. If the configured Edge installation is absent, run `npx playwright install chromium` first.

**Reproduced** on 20 December 2026 (UTC+8) from a fresh public clone without an environment file. 141 Vitest cases passed. All 35 browser cases passed on the fresh clone and public deployment. Three storage cases were also rerun on native PostgreSQL. See the [versioned report](docs/evidence.md), [per-test output](docs/suite.json), [local transport timings](docs/transport.json) and [failure log](docs/failures.md).

### Take an offline copy

After `npm ci`, run `npm run offline` and keep the four files in `out/offline` together. Open **Canon.html** directly in a desktop browser. No local server or account is needed. The sandbox, private lab walkthrough, interactive checks and three study views share the web app's components. The film and its caption download sit beside the page. External GitHub links still need internet access. Refreshing or leaving a view clears work in progress.

Run `npm run test:offline` to exercise the [disconnected browser check](scripts/check-offline.mjs). The player requires H.264 support. Use Edge or an installed Playwright Chromium with a suitable decoder. The [build script](scripts/offline.mjs) uses [esbuild](https://esbuild.github.io/) and includes third-party license notices.

## Follow the evidence in the code

| Question | Where to look |
|---|---|
| How can 14:00 mean two different decisions? | [Field model](src/core/model.ts), [read rules](src/core/read.ts) and [confirmed examples](src/demo/scenario.ts) |
| Why can a correct time have an obsolete reference? | [Replacement paths](src/core/trail.ts), [historical pin check](src/core/pin.ts) and [pin tests](tests/pin.test.ts) |
| Which warnings are justified? | [36 bilingual cases](tests/fixtures/notices.ts), [before and after](docs/notices.json) and [interactive replay](https://canon-cosmo-2026.vercel.app/proof) |
| What did the Discord test actually measure? | [Gateway delivery](scripts/delivery.ts), [receipt export](scripts/lab-report.ts), [observations](src/demo/lab-results.json) and [timing calculations](src/demo/lab.ts) |
| Who can publish or resolve? | [Previews and commit-time checks](src/core/write.ts), [Discord roles](src/discord/config.ts) |
| What if updates arrive out of order? | [Replay](src/core/replay.ts), [independent expected results](tests/fixtures/expected.ts) and [all 24 + 6 arrival orders](tests/core.test.ts) |
| What if a teacher edits a message during review? | [Discord re-read](src/discord/commands.ts), [transactional ledger](src/store/postgres.ts) and [race tests](tests/store.test.ts) |
| What if parsing fails? | [English and Chinese extraction](src/extract/index.ts), [exam start selection](src/extract/clock.ts) and [manual field editor](src/web/Editor.tsx) |

Each course event has six revision streams, one per section and field. A correction names the prior decision it replaces. A discrepancy names the decision it challenges and leaves its value unresolved. A ruling names every open discrepancy it closes. A stale preview cannot overwrite a newer revision. The trigrams in two announcement templates can overlap by **37/43** even while their times differ. Text similarity never grants authority.

## Discord is a separate environment

[Private lab instructions](docs/discord.md) cover the signed Next.js endpoint, local gateway and PostgreSQL. The [example environment](.env.example) lists `DISCORD_APPLICATION_ID`, `DISCORD_PUBLIC_KEY`, `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`, `DISCORD_CHANNEL_ID`, `DISCORD_TEACHER_ROLE`, `DISCORD_LEAD_ROLE`, `DISCORD_TA_ROLE`, `DATABASE_URL` and `CANON_WRITES`. Writes default to off. Keep these settings server-side.

The connector only handles active interactions in the configured course channel. Approved decisions retain staff identity, an original version, short text and reasons. Check the [data and removal policy](docs/discord.md#data-and-removal) before use. In the private Gateway run before the exam-start fix, Discord acknowledged all 51 interactions within three seconds. Eight opened forms. For all 43 deferred replies the app checked the private flag twice and verified the returned content. The [timing report](docs/evidence.md#timing-and-visibility) excludes client rendering. Visibility to another person remains untested. No staff workload or student benefit has been measured.

## Authorship and credits

Solo College / University Division entry for Cosmo Hacks 2026, Tech for Student & Community Life. The pre-event work was a written product and evaluation plan. The implementation, tests, deployment and video were produced during the build window. OpenAI Codex provided substantial design review, programming, test generation and execution, debugging, public project comparison, deployment, writing and video production assistance. Codex also ran the private Discord rehearsal with a single test account and temporary roles. The application uses local deterministic rules and human confirmations. It makes no runtime model calls. [Project story and disclosure](docs/devpost.md).

Built with [TypeScript](https://www.typescriptlang.org/), [Next.js](https://nextjs.org/), [React](https://react.dev/), [PostgreSQL](https://www.postgresql.org/), [node-postgres](https://node-postgres.com/) and [discord.js](https://discord.js.org/). Testing uses [Vitest](https://vitest.dev/), [fast-check](https://fast-check.dev/), [PGlite](https://pglite.dev/), [Playwright](https://playwright.dev/) and [axe](https://github.com/dequelabs/axe-core). Hosting by [Vercel](https://vercel.com/).

The original interface uses [Lucide](https://lucide.dev/), [DM Sans](https://fontsource.org/fonts/dm-sans) and [Newsreader](https://fontsource.org/fonts/newsreader). The edited walkthrough uses captured web states, cropped synthetic posts and replies from a private Discord run, original diagrams, [Canvas](https://github.com/Brooooooklyn/canvas), [FFmpeg](https://ffmpeg.org/) and a synthetic English voice (Kokoro-82M, `af_heart` via [Kokoro ONNX](https://github.com/thewh1teagle/kokoro-onnx)). [Captions](docs/media/canon-en.srt) · [MP4](https://canon-cosmo-2026.vercel.app/canon.mp4).
