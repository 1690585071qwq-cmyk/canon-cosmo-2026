import { it, expect } from "vitest"
import { commands, handler, asSource } from "../src/discord/commands"
import { type Input, type Member, type Message } from "../src/discord/http"
import { type Settings } from "../src/discord/config"
import { type Proposal } from "../src/core/model"
import { replay } from "../src/core/replay"
import { commit } from "../src/core/write"
import { check } from "../src/core/read"
import { exam, M1, M2, M3, M6, initial } from "../src/demo/scenario"
const config: Settings = {
  app: "10",
  course: exam,
  writes: true,
  roles: { Teacher: "20", TA: "30", "Course lead": "40" },
}
const teacher: Member = { user: { id: "1" }, roles: ["20"] },
  student: Member = { user: { id: "2" }, roles: [] },
  assistant: Member = { user: { id: "3" }, roles: ["30"] }
const base = { application_id: "10", channel_id: exam.channel, guild_id: exam.space, token: "synthetic" }
const message = (id: string, content: string, member = teacher): Message => ({
  id,
  content,
  author: member.user,
  timestamp: new Date().toISOString(),
  channel_id: exam.channel,
})
function command(name: string, m: Message, member = teacher): Input {
  return {
    ...base,
    id: crypto.randomUUID(),
    member,
    type: 2,
    data: { name, type: 3, target_id: m.id, resolved: { messages: { [m.id]: m } } },
  }
}
function click(custom_id: string, member = teacher): Input {
  return { ...base, id: crypto.randomUUID(), member, type: 3, data: { custom_id } }
}
function button(reply: { components?: unknown[] }, index = 0) {
  return (reply.components![0] as { components: { custom_id: string }[] }).components[index].custom_id
}
function scenario() {
  let s = replay(exam, [])
  const posts = new Map<string, Message>()
  const drafts = new Map<string, Proposal>()
  const app = handler(
    config,
    {
      async message(id) {
        return posts.get(id)!
      },
      async member(id) {
        return [teacher, student, assistant].find((m) => m.user.id === id)!
      },
    },
    {
      async get() {
        return s
      },
      async draft(p) {
        drafts.set(p.id, p)
      },
      async find(id, who) {
        const p = drafts.get(id)!
        if (p.actorId !== who.id) throw Error()
        return p
      },
      async save(p, a) {
        const next = commit(s, p, a, new Date().toISOString())
        const retry = s === next
        s = next
        return { state: s, retry }
      },
    },
  )
  async function start(m: Message, member: Member, values: Record<string, string>, name = commands[1]) {
    posts.set(m.id, m)
    const i = command(name, m, member)
    const modal = app.modal!(i)!
    const submit: Input = {
      ...i,
      type: 5,
      data: {
        custom_id: modal.custom_id,
        components: Object.entries(values).map(([custom_id, value]) => ({
          component: { custom_id, value },
        })),
      },
    }
    return app.handle(submit)
  }
  return { app, posts, drafts, start, state: () => s }
}
it("Discord · confirmed posts, versioned snapshot and private section choice", async () => {
  const { app, start, posts, state, drafts } = scenario()
  for (const [post, who, values] of [
    [
      message("100", M1.text),
      teacher,
      { section: "AB", time: "14:00", room: "Hall A", bring: "one A4 sheet" },
    ],
    [message("200", M2.text, assistant), assistant, { section: "AB", room: "B204" }],
    [message("300", M3.text), teacher, { section: "B", time: "16:00" }],
  ] as [Message, Member, Record<string, string>][]) {
    const draft = await start(post, who, values)
    expect(draft.content).toContain("Review publish")
    const saved = await app.handle(click(button(draft), who))
    expect(saved.content).toContain("Saved")
  }
  const origin = posts.get("100")!
  const repost = {
    ...message("400", "", student),
    message_reference: { type: 1, message_id: "100", channel_id: exam.channel },
    message_snapshots: [{ message: { content: origin.content, timestamp: origin.timestamp } }],
  }
  posts.set(repost.id, repost)
  const view = await app.handle(command(commands[0], repost, student))
  const select = button(view, 1)
  expect((await app.handle(click(select, teacher))).content).toContain("own")
  const out = await app.handle(click(select, student))
  expect(out.content).toContain("[16:00]")
  expect(out.content).toContain("/300)")
  expect(out.content).toContain("/200)")
  expect(out.content).toContain("/100)")
  expect(out.content).toContain("Changed")
  repost.message_snapshots[0].message.content = M1.text + "!"
  expect((await app.handle(click(select, student))).content).toContain("Unverified")
  expect(state().log).toHaveLength(3)
  expect(drafts.size).toBe(3)
  const restore = await start(message("600", M6.text), teacher, { section: "B", time: "14:00" })
  const done = await app.handle(click(button(restore)))
  expect(done.content).toContain("/600")
  expect(state().cells["B.time"].current?.record.source.id).toBe("600")
})
it("Discord · preview only the author’s own original, reject revocation and changed versions", async () => {
  const { app, start, state } = scenario()
  const m = message("100", M3.text)
  expect(app.modal!(command(commands[1], m, student))).toBeUndefined()
  const draft = await start(m, teacher, { section: "B", time: "16:00" })
  const save = button(draft)
  expect((await app.handle(click(save, { ...teacher, roles: [] }))).content).toContain("cannot publish")
  m.edited_timestamp = new Date(Date.now() + 3000).toISOString()
  expect((await app.handle(click(save))).content).toContain("Source changed")
  expect(state().log).toHaveLength(0)
  const denied = await start(message("200", M3.text, assistant), assistant, {
    section: "B",
    time: "14:00",
  })
  expect(denied.content).toContain("permission")
})
it("Discord · forwards never get the clicker or forwarder’s authority", () => {
  const m = message("4", M1.text, teacher)
  const s = initial()
  const post = asSource(
    config,
    {
      ...m,
      message_reference: { type: 1 },
      message_snapshots: [{ message: { content: M1.text, timestamp: M1.sent! } }],
    },
    M1.author,
    s,
  )
  expect(post.author).toBeNull()
  expect(check(s, post, "B")[0].status).toBe("unverified")
})
