# Private Discord lab

[Public sandbox](https://canon-cosmo-2026.vercel.app/) · [Automated evidence](evidence.md) · [Interaction endpoint](../src/app/api/discord/route.ts) · [Gateway](../scripts/gateway.ts)

The public demo works without Discord. The connector is a **test implementation for one approved text channel shared by A and B**. It has passed local protocol and database checks. Live Discord acceptance is still open. Use synthetic announcements only. Keep `CANON_WRITES=off` until checking the installation and privileges.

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

[The signed transport exercise](../scripts/transport-smoke.ts) starts its own local production server, creates temporary Ed25519 keys and uses the built route. It authenticates exact request bytes, rejects a modified body, handles PING, opens direct modals, saves four updates and rechecks a forward after 14:00 is restored. It intercepts Discord REST in that child process only and removes its own test records on exit. The [timings](transport.json) do not test the Discord service.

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

**Checking a saved pin.** Select a full two-section Canon summary with **Check with Canon**. It can also be a forwarded snapshot carrying that summary. The app replays this course’s committed prefix, compares the full body including source labels, and then reports changes against the current records. Incomplete and edited summaries that retain the marker get a mismatch response. An unmarked paste is ordinary text. The sender and copy time remain unverified. Only the displayed, currently readable content is compared. A saved summary cannot be used directly as a staff update. The pin must still be edited manually.

The [handler](../src/discord/commands.ts) validates the application, guild, channel, interacting member and target. A signed interaction carries the roles of the caller on each action. The selected author's role is looked up separately for possible unconfirmed changes. A [forwarded snapshot](https://docs.discord.com/developers/resources/message#message-snapshot-object) is never assumed to name its original author.

The [HTTP route](../src/discord/http.ts) verifies the signed timestamp and raw body before parsing, with a five-minute freshness window. PING gets type 1. A direct modal gets type 9. For deferred work the first response is type 5 with `flags: 64`. Next's `after` then edits the original response with mentions disabled. The [Discord deadline](https://docs.discord.com/developers/interactions/receiving-and-responding) applies to the initial response. A successful DB transaction and a successful response edit are separate outcomes. If delivery fails, check the record before trying a new operation. Reusing the same button while the preview is valid is idempotent.

## Live checklist

**Unexecuted.** These are gates for a dedicated lab and a future pilot. The scripted results above cannot close them.

- With writes off, run Apps → Check with Canon as a student and as staff. Confirm the course and both sections are clear. Verify that the first and final replies are invisible to a separate, consenting test observer.
- Measure the first, repeated and artificially delayed request in the actual hosting environment. Independently record initial acknowledgement and final result. Recheck after an idle period. No public fallback.
- Only for authorized synthetic testing, set `CANON_WRITES=on` and restart the chosen transport. Start with [M1–M3](../src/demo/scenario.ts). Check a forward and a rumor as a student. Have the teacher restore 14:00 for B. Recheck as a student and verify that A and B cite different originals. The TA must fail on time.
- Test a newer unrecorded notice, a conflict and both rulings in separate clean test events. Revoke a role, edit a source, race two previews and simulate a failed database save. No stale decision, leak, misleading summary or confirmed time on hold is acceptable.
- Review accessible links in the target channel before manually editing any pin. Record only approved, redacted evidence. Return writes to off when done. A browser demonstration or single-account check cannot establish cross-account privacy.

## Data and removal

No chat subscription, history search, automatic pin or external inference service. Checks stay transient in the app. The database stores staff previews, approved decisions and disputes, per-field revisions, short source text, message and author identifiers, timestamps, roles and reasons. A source can include private information even when short. Use only dedicated posts with no personal details. Both sections must be allowed to see every shared field and source in this channel.

Previews expire for use after ten minutes. Expired rows are physically removed on later drafts. For a dormant installation the operator should remove expired previews and dispose of the test database on the agreed deletion date. A running gateway process must be stopped or restarted after configuration changes.

For an authorized source removal run `npx tsx scripts/remove-source.ts MESSAGE_ID --confirm` locally. This clears stored text, link, actor identity, reason and related previews for every version of that post. Decisions, message IDs, non-personal field values, roles, timestamps and reference chains remain. Review other fields, Discord itself, copied pins, logs and backups separately. Full account erasure requires additional work. Use an agreed retention plan and deletion channel before real use. No real course pilot is authorized by this setup.
