# Related work and the difference to test

**A saved pin can have six correct answers and one out-of-date reference.** The question is whether someone opening an old forward can see that distinction without reconstructing the chat.

[Try the example](https://canon-cosmo-2026.vercel.app/) · [Inspect the tests](https://canon-cosmo-2026.vercel.app/proof) · [Study design](protocol.md)

## Try it before reading the comparison

1. Open **Check a saved pin**. The selected historical snapshot predates the change for B. Five of its six answers still match.
2. Close it. Choose **Teacher tools → Restore 14:00 for B → Preview update → Confirm update**.
3. Check the same pin. All six values match. Only B’s time has a different supporting decision. A still uses D1. B now uses D6.
4. Select **Trace this change** on B’s time to inspect the earlier wording. Open **Compare sections** and select each time on B’s path. The middle decision moved B to 16:00. The last one restored 14:00. B’s first notice alone no longer explains the result.

![A saved snapshot with six matching values and one changed citation](media/audit.png)

See the [private Discord test](https://canon-cosmo-2026.vercel.app/lab) for a second version of this problem. There, the old pin shows a teacher’s 14:00 but a lead has since settled a dispute. Steps 7 and 8 show the same pinned post before and after the manual edit.

## Where ideas overlap

The comparison below uses the public descriptions of these projects. It is a feature review, without access to unpublished entries, private code or head-to-head performance data. The final column describes a concrete test of Canon. It does not assume that another project lacks an undocumented feature.

| Public project | Shared problem or technique | What to test in Canon |
|---|---|---|
| [OpenEvents](https://devpost.com/software/openevents) | The closest conceptual match. It compares contradictory event attributes, traces evidence and distinguishes copies from independent sources. | Give the same forward to A and B. A teacher can change B’s time, a TA can change both rooms, and the forward cannot publish anything. |
| [Quad](https://devpost.com/software/quad-tqhwdg) | Campus event revisions, including a room change on a stable page. | Return just B to the original time. Inspect two different source chains for identical clock readings. |
| [CampusCue](https://devpost.com/software/campuscue-from-notice-to-action) | A student can trace a detail in a notice to its original sentence. | Inspect an old sentence where the room is obsolete but the materials rule is still current. |
| [Rootline](https://devpost.com/software/rootline-180o4c) | Checks forward history by finding earlier public versions and inferring a likely lineage. | Compare the referenced forward with a plain-text copy. Only recorded links to a matching version can establish the old source. |
| [ClassBridge](https://devpost.com/software/classbridge-nuhaez) | Extracts school notice details such as rooms and materials from text or images. | Confirm a full notice with exactly one change. The other fields must keep their prior references. Canon accepts text and manual entries only. |
| [Eventory](https://devpost.com/software/eventory-pnfrq1) | Finds academic deadlines and events in Discord conversations. | Try **Missed update**. The newer post needs to be selected before it can raise a warning. |
| [HackBridge](https://devpost.com/software/hackbridge-cgo0nl) | Uses Discord to maintain a hackathon website, including announcements and schedules. | Check the original forward in a private reply. The linked decision can change even if the visible time has returned to its old value. |
| [Scrappy](https://devpost.com/software/scrappy-t24sf5) | Delivers classroom updates to student Discord channels. | Compare a student rumor, a teacher update and a TA room correction. Only permitted staff can commit a change. |
| [CourseKnight](https://devpost.com/software/courseknight) and [canvaswatch](https://github.com/drrnb/canvaswatch) | Move course data from Canvas to Discord. | Check an existing message against previously approved changes. The connector has no chat-reading subscription. |

An accurate, manually maintained pin is a particularly strong alternative. It can already state the correct plan and cite every source. The [student exercise](https://canon-cosmo-2026.vercel.app/study) keeps that pin in both conditions. The [maintainer exercise](https://canon-cosmo-2026.vercel.app/study/maintain) includes manual pin edits and rework. Whether the extra check helps enough to justify its cost remains open.

## Name and search scope

**Canon · Class Repost Check** uses a descriptive subtitle because other projects also use Canon. [Canon](https://devpost.com/software/canon-rgz3yc) concerns continuity across episodes of a story. [Canon — Your channel remembers](https://devpost.com/software/canon-your-channel-remembers) curates Twitch community lore.

Checked 20 December 2026 (UTC+8). Queries covered the event name, both project names, classroom reposts, conflicting event fields, school notice citations, pinned messages and Discord course updates on Devpost and GitHub. The [Cosmo Hacks gallery](https://cosmohacks.devpost.com/project-gallery) had not yet been published. The twelve examples above are public comparators across projects, with no claim that they entered this event. I did not find the full classroom workflow above described in these examples. The search cannot establish uniqueness or rule out overlap with other entries.
