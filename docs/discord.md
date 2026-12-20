# Private Discord lab

[Open the Discord walkthrough](https://canon-cosmo-2026.vercel.app/lab) · [Public sandbox](https://canon-cosmo-2026.vercel.app/) · [Automated evidence](evidence.md) · [Interaction endpoint](../src/app/api/discord/route.ts) · [Gateway](../scripts/gateway.ts)

The public demo works without Discord. The connector is a **test implementation for one approved text channel shared by A and B**. It has passed local signed-request and database checks. A real Gateway session in a private lab exercised both reads and authorized synthetic writes. A second person has yet to check visibility. Use synthetic announcements only. Keep `CANON_WRITES=off` until checking the installation and privileges.

## Local verification

Use Node 24 and a dedicated, disposable PostgreSQL database on localhost. Copy [.env.example](../.env.example) to `.env.local` once, leaving any existing file intact. Set `DATABASE_URL` privately. Do not put credentials into the repo, browser, screenshots or logs.

```sh
npm ci
npm run db:init
npm run build
npm run test:transport
```

Run the same storage tests against that database with the explicit opt-in below. Tests use an isolated synthetic course key. Use a test database that you can discard after the run.

```powershell
$env:CANON_TEST_PG = 'yes'
node --env-file=.env.local node_modules/vitest/vitest.mjs run tests/store.test.ts
Remove-Item Env:CANON_TEST_PG
```

On macOS or Linux use `CANON_TEST_PG=yes node --env-file=.env.local node_modules/vitest/vitest.mjs run tests/store.test.ts`. Without opt-in, `npm test` uses PGlite.

[The signed transport exercise](../scripts/transport-smoke.ts) starts its own local production server, creates temporary Ed25519 keys and uses the built route. It authenticates exact request bytes, rejects a modified body, handles PING, opens direct modals, saves six updates and rechecks a forward after 14:00 is restored. The last two decisions exercise a notice with a start and end, then a manual start that survives a database read. It intercepts Discord REST in that child process only and removes its own test records on exit. The [timings](transport.json) do not test the Discord service.

## Install in a private lab

1. Use a dedicated server named **Canon Lab**, an ordinary shared text channel **#cs101-midterm**, and three unprivileged display roles **Canon Lead**, **Canon Teacher**, **Canon TA**. Keep any test role assignment deliberate and temporary. Server ownership alone gives no course role.
2. The account owner creates a dedicated application in the [Developer Portal](https://discord.com/developers/applications). Keep its bot token private. Set `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`, `DISCORD_CHANNEL_ID` locally. The IDs identify the approved lab and channel. Never use a personal Discord session token.
3. Run `npm run setup:discord`. If Discord rejects access to the guild, the helper prints the [guild-locked installation URL](https://docs.discord.com/developers/topics/oauth2) for that app. The owner reviews the application, server and permissions before authorizing. The requested scopes are `bot` and `applications.commands`, with [View Channel and Read Message History](https://docs.discord.com/developers/topics/permissions) only. No administrator, role management, pinning or send-message grant is requested. Restrict actual effective channel access, including inherited permissions, to the lab.
4. Run the helper again after installation. It checks server and channel names, a unique mapping and ordinary role permissions. It fills empty `DISCORD_APPLICATION_ID`, `DISCORD_PUBLIC_KEY`, `DISCORD_LEAD_ROLE`, `DISCORD_TEACHER_ROLE` and `DISCORD_TA_ROLE` in `.env.local`. It refuses conflicting values. `npm run roles` is a dry run. Neither creates roles nor assigns people.
5. Run `npm run register` for the dedicated guild. It upserts four [message commands](https://docs.discord.com/developers/interactions/application-commands#message-commands) for the configured app. Check with Canon is read-only even when staff invoke it. Other commands reject writes while the switch is off.
6. Select one transport. **Gateway** uses `npm run bot` with the Interactions Endpoint URL left unset. **HTTP** needs a separate HTTPS deployment with the same server-only settings, reachable PostgreSQL and `/api/discord` as the Interactions Endpoint URL. Do not point it at the public demo. A cloud function cannot connect to a laptop’s localhost. [Discord’s two delivery methods](https://docs.discord.com/developers/interactions/overview) are mutually exclusive.

The [message-content exception](https://docs.discord.com/developers/events/gateway) covers the target of a message command. The first private check includes both sections where space permits. Later button clicks and writes re-read that exact post with REST. Text may be unavailable even with channel access. For a synthetic staff original, explicitly mention the test app if needed, then verify the full read and save paths. Do not enable broad message access just for convenience. A missing, edited or unreadable source must stop confirmation.

## How decisions work

| Action on a message | Rule |
|---|---|
| **Check with Canon** | Selected post and approved records only. A verifiable forwarded snapshot needs the original channel, message, content and exact version. A pasted copy, the person clicking and the forwarder's role cannot supply its authority. |
| **Preview update** | Staff select their own short original and review the affected sections, field values, revisions and superseded decisions. Choose A, B or AB explicitly if missing. Blank fields are skipped. Uppercase `CLEAR` removes a room or materials requirement. The TA may update rooms only. |
| **Flag discrepancy** | A teacher or lead must give a reason and a newer independent original with one explicit conflicting field. Only that field is held. |
| **Resolve discrepancy** | A course lead selects a permitted candidate or the existing value and supplies a reason. The resulting decision must close every dispute in the preview. |

**Choosing an exam start.** In **Preview update**, use the suggested start only if it matches the exam. Leave Time blank to skip it. A notice that gives only an arrival time or says the exam time is unchanged leaves this field empty. If you have independently verified the start, enter `START 15:45` using 24-hour time. Review the **Manual exam start** message and confirm only the intended change. A manual value is labelled separately from its context link. Editing a suggested start on a multi-time notice also requires this explicit form. This does not grant a TA or student time permissions and cannot be used to flag a discrepancy.

**Checking a saved pin.** Select a full two-section Canon summary with **Check with Canon**. It can also be a forwarded snapshot carrying that summary. The app replays this course’s committed prefix, compares the full body including source labels, and then reports changes against the current records. Incomplete and edited summaries that retain the marker get a mismatch response. An unmarked paste is ordinary text. The sender and copy time remain unverified. Only the displayed, currently readable content is compared. A saved summary cannot be used directly as a staff update. The pin must still be edited manually. **Get pin text** rebuilds the shared summary on demand, checks the current staff role and returns a private copy. A disputed field remains on hold.

The [handler](../src/discord/commands.ts) validates the application, guild, channel, interacting member and target. A signed interaction carries the roles of the caller on each action. The selected author's role is looked up separately for possible unconfirmed changes. A [forwarded snapshot](https://docs.discord.com/developers/resources/message#message-snapshot-object) is never assumed to name its original author.

The [HTTP route](../src/discord/http.ts) verifies the signed timestamp and raw body before parsing, with a five-minute freshness window. PING gets type 1. A direct modal gets type 9. For deferred work the first response is type 5 with `flags: 64`. Next's `after` then edits the original response with mentions disabled. The [Discord deadline](https://docs.discord.com/developers/interactions/receiving-and-responding) applies to the initial response. A successful DB transaction and a successful response edit are separate outcomes. If delivery fails, check the record before trying a new operation. Reusing the same button while the preview is valid is idempotent.

## Live checklist

**Tested in a private server on 20 December 2026 (UTC+8).** This run predates the new time checks. The manual `START` path has been tested locally with simulated Discord REST. One tester used the ordinary Discord client, switched roles and posted synthetic notices. The bot ran locally with no Gateway intents and the Interactions Endpoint URL unset. The web demo runs independently. The [receipts and scope](evidence.md#a-real-discord-run) identify which conditions actually ran.

| Step | Observed | What still needs a separate check |
|---|---|---|
| Read with writes off | Right-click a message → Apps → Check with Canon. The real forward after the ruling showed different time sources for A and B. The time and room links were opened in the channel. | Independent observer in the same channel. |
| Timing | First request 680 ms initial and 1,765 ms complete. Repeat 825 and 1,995 ms. A delayed request after 340 s idle was acknowledged at 940 ms and completed at 5,402 ms. | Other networks, client rendering and a hosted HTTP cold start. |
| Publish in the lab | Owner with no staff role denied. Teacher original, TA room change and B time revision saved. TA time rejected. Duplicate and stale confirmations did not add a decision. | Real course staffing and adoption. |
| Restore and dispute | Teacher restored B to 14:00. A different proposed time, 15:00, put only B’s time on hold. A lead kept 14:00. Removing a role blocked a previously available staff button. | Accepting the alternative and the exact 16:00 versus 15:00 example have automated coverage. |
| Edit the pin | Staff used **Get pin text**, reviewed both sections, then edited the pin manually. A recheck after restart matched all six answers and references. | A copied summary alone cannot authenticate the sender or time of copying. |

### Repeat in a dedicated lab

1. Run a normal read with writes disabled. With the approved test account select a synthetic post in the configured channel. Confirm the two sections, private indicator and clickable sources. Record consent before adding an independent observer.
2. For diagnostics only, start `npm run bot -- --check-channel` in **Canon Lab**. After delivery the app compares a readable target with an attempted ordinary-channel read of the ephemeral message. Unknown message counts only when the control succeeds. An inaccessible target or unrelated error is inconclusive.
3. With writes off, use `npm run bot -- --slow-check` for a 3,500 ms delay after acknowledgement. A real test includes an idle interval. Stop that process before testing writes. Run one Gateway instance at a time.
4. In the approved synthetic lab, enable `CANON_WRITES=on` privately and restart. Use [M1–M3](../src/demo/scenario.ts), explicitly mentioning the test app in the staff originals if needed. Preview at the original and confirm the fields as the appropriate role. Try the rejected TA time and two previews before confirming either. With no course role, check the native forward. Restore only B as the teacher and compare the two time links.
5. Flag a newer independent notice with a reason. Inspect both candidate sources and verify that the room still has a usable answer. Resolve as lead. Review the new summary and edit the same pin by hand. Switch back to the student view, choose the earlier pin or the edited post and check both values and references. Remove temporary course roles and return writes to off.
6. The [Gateway](../scripts/gateway.ts) writes one timing row per handled request. Direct stdout to a private log per session, keep stderr separate and audit errors before reporting completeness. For example, `node --import tsx scripts/lab-report.ts .local/session.log` prints a [restricted export](../scripts/lab-report.ts) that rejects unknown fields and gaps. Verify the result manually before sharing. The [delivery tests](../tests/delivery.test.ts) include conflicting privacy signals and lost edits.

Before any actual class pilot, independently confirm privacy at acknowledgement and final delivery. Recheck deleted and edited sources, simulate failed storage and review retention with the course owner. The synthetic lab grants no permission to test on real students.

## Data and removal

No chat subscription, history search, automatic pin or external inference service. Checks stay transient in the app. The database stores staff previews, approved decisions and disputes, per-field revisions, short source text, message and author identifiers, timestamps, roles and reasons. A source can include private information even when short. Use only dedicated posts with no personal details. Both sections must be allowed to see every shared field and source in this channel.

Previews expire for use after ten minutes. Expired rows are physically removed on later drafts. For a dormant installation the operator should remove expired previews and dispose of the test database on the agreed deletion date. A running gateway process must be stopped or restarted after configuration changes.

For an authorized source removal run `npx tsx scripts/remove-source.ts MESSAGE_ID --confirm` locally. This clears stored text, link, actor identity, reason and related previews for every version of that post. Decisions, message IDs, non-personal field values, roles, timestamps and reference chains remain. Review other fields, Discord itself, copied pins, logs and backups separately. Full account erasure requires additional work. Use an agreed retention plan and deletion channel before real use. No real course pilot is authorized by this setup.
