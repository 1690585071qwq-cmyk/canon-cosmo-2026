import { it, expect } from "vitest"
import { commands, handler, asSource } from "../src/discord/commands"
import { type Input, type Member, type Message } from "../src/discord/http"
import { type Settings, identify } from "../src/discord/config"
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
it("Discord · date and zone mismatches cannot become drafts or apparent corrections", async () => {
  const { app, state, drafts } = scenario()
  for (const [id, body] of [
    ["811", "B 班 1 月 16 日 15:30。"],
    ["812", "Section B starts at 15:30 UTC-5."],
    ["813", "Section B on 16/1 at 15:30."],
    ["814", "B 班今天 15:30 开考。"],
  ]) {
    const msg = message(id, body)
    const update = command(commands[1], msg)
    expect(app.modal!(update)).toBeUndefined()
    const denial = await app.handle(update)
    expect(denial.content).toMatch(/date|time zone/i)
    const lookup = await app.handle(command(commands[0], msg, student))
    expect(lookup.content).not.toContain("Unconfirmed update")
    expect(lookup.content).toMatch(/date|time zone/i)
  }
  expect(state().log).toHaveLength(0)
  expect(drafts.size).toBe(0)
})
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
it("Discord · saved pins are checked privately and cannot be recycled as updates", async () => {
  const { app, start, drafts, state } = scenario()
  const write = async (id: string, text: string, v: Record<string, string>) => {
    const draft = await start(message(id, text), teacher, v)
    return (await app.handle(click(button(draft)))).content
  }
  const copy = await write("100", M1.text, {
    section: "AB",
    time: "14:00",
    room: "Hall A",
    bring: "one A4 sheet",
  })
  await write("300", M3.text, { section: "B", time: "16:00" })
  const lookup = async (text: string) =>
    app.handle(command(commands[0], message("450", text, student), student))
  expect((await lookup(copy)).content).toMatch(/5 \/ 6[\s\S]*B · Time · Value changed/)
  await write("600", M6.text, { section: "B", time: "14:00" })
  const refs = await lookup(copy.slice(copy.indexOf("CS101")))
  expect(refs.content).toMatch(/6 \/ 6[\s\S]*New source[\s\S]*Ref 1[\s\S]*Ref 3/)
  expect(refs.content).toContain("[14:00 Ref 3](https://discord.com/channels/sandbox/course/600)")
  expect(refs.content).not.toContain("course/100")
  state().log[2].source.audience = ["B"]
  expect((await lookup(copy)).content).not.toContain("course/600")
  expect(refs.components).toBeUndefined()
  expect((await lookup(copy.replace("A4", "A3"))).content).toContain("Cannot match")
  const m = command(commands[1], message("470", copy))
  expect(app.modal!(m)).toBeUndefined()
  expect((await app.handle(m)).content).toContain("original notice")
  expect(state().log).toHaveLength(3)
  expect(drafts.size).toBe(3)
})
it("Discord · admitting students at 15:30 cannot itself change the exam start", async () => {
  const { app, start, state, drafts } = scenario()
  const d = await start(message("101", M1.text), teacher, {
    section: "AB",
    time: "14:00",
    room: "Hall A",
    bring: "one A4 sheet",
  })
  await app.handle(click(button(d)))
  const doors = {
    ...message("120", "Section B, doors open at 15:30."),
    timestamp: new Date(Date.now() + 1000).toISOString(),
  }
  const reply = await app.handle(command(commands[0], doors, student))
  expect(reply.content).not.toContain("Unconfirmed update")
  const attempt = await start(doors, teacher, { section: "B", time: "15:30" })
  expect(attempt.content).toContain("exam start")
  expect(attempt.components).toBeUndefined()
  expect(state().log).toHaveLength(1)
  expect(drafts.size).toBe(1)
})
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
  expect(view.content).toMatch(/Section A[\s\S]*14:00[\s\S]*Section B[\s\S]*16:00/)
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
it("Discord · initial check works without a second REST read and rejects an unrelated exam", async () => {
  const { app, state } = scenario()
  const target = message("111", "Section B at 16:00", student)
  const answer = await app.handle(command(commands[0], target, student))
  expect(answer.content).toContain("Section A")
  expect(answer.content).toContain("Section B")
  expect(answer.content).toContain("Evidence incomplete")
  expect(state().log).toHaveLength(0)
  const other = message("112", "CS101 final exam for Section B at 12:00")
  expect((await app.handle(command(commands[0], other))).content).toContain("midterm only")
  for (const m of [
    other,
    { ...target, author: teacher.user, attachments: [{}] },
    message("long", "x".repeat(501)),
    { ...target, author: { ...teacher.user, bot: true } },
  ]) {
    expect(app.modal?.(command(commands[1], m))).toBeUndefined()
  }
  expect(identify({ ...config, roles: { TA: "20", Teacher: "20" } }, teacher).role).toBe("Student")
})
it.each(["15:00", "16:00"])(
  "Discord · a disputed time stays out of the pin until the lead selects %s",
  async (value) => {
    const { app, start, state } = scenario()
    const leader: Member = { user: { id: "5" }, roles: ["40"] }
    const other: Member = { user: { id: "6" }, roles: ["20"] }
    const saved = await start(message("301", M3.text), teacher, { section: "B", time: "16:00" })
    await app.handle(click(button(saved)))
    const conflict = {
      ...message("302", "Section B starts at 15:00 per the exam office.", other),
      timestamp: new Date(Date.now() + 2000).toISOString(),
    }
    const flag = await start(
      conflict,
      other,
      { section: "B", time: "15:00", reason: "Exam office conflict" },
      commands[2],
    )
    expect(flag.content).toContain("Published · 16:00 (Ref 1)")
    expect(flag.content).toContain("Candidate · 15:00 (This notice)")
    expect(flag.content).toContain("Put this field on hold")
    expect(flag.content).not.toContain("→")
    const held = await app.handle(click(button(flag), other))
    expect(held.content).toContain("on hold")
    expect(held.content).not.toContain("16:00")
    const privateView = await app.handle(command(commands[0], conflict, student))
    expect(privateView.content).toMatch(/On hold[\s\S]*16:00[\s\S]*15:00/)
    const values = { section: "B", time: value, reason: "Exam office has verified the final decision" }
    const denied = await start(message("303", "Section B " + value), teacher, values, commands[3])
    expect(denied.content).toContain("permission")
    const grant = await start(message("304", "Section B " + value, leader), leader, values, commands[3])
    expect(grant.content).toContain("Published · 16:00 (Ref 1)")
    expect(grant.content).toContain("Candidate · 15:00 (Ref 2)")
    expect(grant.content).toContain(value === "16:00" ? "Keep 16:00" : "Adopt 15:00")
    expect(grant.content).toContain("new source")
    expect(grant.content).not.toContain("→")
    const resolved = await app.handle(click(button(grant), leader))
    expect(resolved.content).toContain("Time " + value)
    expect(state().cells["B.time"].disputes).toEqual([])
    expect(state().cells["B.time"].current?.record.intent).toBe("resolve")
    expect(state().log).toHaveLength(3)
  },
)
it("Discord · a copyable pin rechecks the viewer and always reads the newest committed snapshot", async () => {
  const { app, start, state } = scenario()
  const m = message("410", M1.text + " <@123456789012345678>")
  const initial = await start(m, teacher, {
    section: "AB",
    time: "14:00",
    room: "Hall A",
    bring: "one A4 sheet",
  })
  expect(initial.content).not.toContain("123456789012345678")
  const saved = await app.handle(click(button(initial)))
  const copy = button(saved)
  const get = click(copy)
  expect((await app.handle(click(copy, student))).content).toContain("own")
  expect((await app.handle(click(copy, { ...teacher, roles: [] }))).content).toMatch(/Only course staff/)
  const pin = (await app.handle(get)).content
  expect(pin).toMatch(/^Current pin text/)
  const block = pin.split("\x60\x60\x60")[1].trim()
  expect(block).toContain("https://discord.com/channels/sandbox/course/410")
  const checkPin = async (text: string) =>
    app.handle(command(commands[0], message("450", text, student), student))
  expect((await checkPin(block)).content).toContain("6 / 6")
  const change = await start(message("411", M3.text), teacher, { section: "B", time: "16:00" })
  expect(change.content).toContain("Ref 1")
  expect(change.content).not.toContain(state().log[0].id)
  await app.handle(click(button(change)))
  const updated = (await app.handle(get)).content
  expect(updated).toMatch(/^Decisions changed.*[\s\S]*16:00.*[\s\S]*Canon snapshot #2/)
  expect((await checkPin(block)).content).toContain("5 / 6")
  const staffCheck = await app.handle(command(commands[0], m, teacher))
  expect(button(staffCheck, 2)).toMatch(/^pin:current:2:/)
  const studentCheck = await app.handle(command(commands[0], m, student))
  expect(JSON.stringify(studentCheck.components)).not.toContain("pin:current")
  expect(studentCheck.content).toContain("14:00 → [16:00]")
  expect(state().log).toHaveLength(2)
})
it("Discord · a TA sees field-specific instructions without creating a partial draft", async () => {
  const { app, start, drafts, state } = scenario()
  const m = message("501", M2.text, assistant)
  const no = await start(m, assistant, { section: "AB", room: "B204", time: "13:00" })
  expect(no.content).toMatch(/leave Time and Materials blank/)
  expect(drafts.size).toBe(0)
  expect((await app.handle(command(commands[1], m, student))).content).toContain("cannot publish")
  const valid = await start(m, assistant, { section: "AB", room: "B204" })
  expect(valid.content).toContain("A.room")
  expect(valid.content).not.toContain("A.time")
  expect(state().log).toHaveLength(0)
})
it("Discord · an unsafe pin, unrelated section or invisible post cannot be saved", async () => {
  const { app, start, posts, state } = scenario()
  const m = message("801", M3.text)
  expect((await start(m, teacher, { section: "B", bring: "@everyone" })).content).toContain("plain")
  expect((await start(m, teacher, { section: "AB", time: "13:00" })).content).toContain("section")
  const draft = await start(m, teacher, { section: "B", time: "16:00" })
  posts.set(m.id, { ...m, content: "" })
  expect((await app.handle(click(button(draft)))).content).toContain("Source changed")
  expect(state().log).toHaveLength(0)
})
it("Discord · multi-clock notice fills only the explicit start and keeps its source", async () => {
  const { app, start, drafts, state } = scenario()
  const m = message("550", "Section B: the exam starts at 15:45 and ends at 17:45. <@10>")
  const modal = app.modal!(command(commands[1], m))!
  expect(modal.components[1]).toMatchObject({ component: { custom_id: "time", value: "15:45" } })
  const reply = await start(m, teacher, { section: "B", time: "15:45" })
  expect(reply.content).not.toContain("manual")
  expect([...drafts.values()][0].items[0]).toMatchObject({ manual: false, value: "15:45" })
  await app.handle(click(button(reply)))
  expect(state().cells["B.time"].current?.entry).toMatchObject({ manual: false, value: "15:45" })
})
it("Discord · a teacher can submit a separately checked time without approving an incidental clock", async () => {
  const { app, start, drafts, state } = scenario()
  const m = message("551", "B 班 15:20 开始安检，考试时间不变。 <@10>")
  const modal = app.modal!(command(commands[1], m))!
  expect(modal.components[1]).toMatchObject({
    label: expect.stringContaining("START HH:mm"),
    component: { custom_id: "time" },
  })
  expect((modal.components[1] as { component: { value?: string } }).component.value).toBeUndefined()
  const attempt = await start(m, teacher, { section: "B", time: "15:20" })
  expect(attempt.content).toContain("START HH:mm")
  expect(attempt.components).toBeUndefined()
  expect(drafts.size).toBe(0)
  const reply = await start(m, teacher, { section: "B", time: "START 15:45" })
  expect(reply.content).toContain("Manual exam start")
  expect(reply.content).toContain("B.time")
  expect(reply.content).toContain("15:45")
  expect(state().log).toHaveLength(0)
  expect((await app.handle(click(button(reply), assistant))).content).not.toContain("Saved")
  expect(state().log).toHaveLength(0)
  expect((await app.handle(click(button(reply)))).content).toContain("Saved")
  expect(state().cells["B.time"].current?.entry).toMatchObject({ manual: true, value: "15:45" })
  expect(state().cells["A.time"].current).toBeNull()
  expect(state().log[0].source.text).toBe(m.content)
})
it("Discord · manual decisions cannot create a dispute, change an unauthorized slot or reuse an edited source", async () => {
  const { app, start, state, posts } = scenario()
  const msg = "Section B: doors open at 15:20."
  const m = message("552", msg)
  const v = { section: "B", time: "START 15:45" }
  for (const result of [
    await start(m, teacher, { ...v, section: "A" }),
    await start(m, teacher, { ...v, time: "START 25:45" }),
    await start(m, teacher, { ...v, reason: "hold" }, commands[2]),
    await start(message("553", msg, assistant), assistant, v),
  ])
    expect(result.components).toBeUndefined()
  const reply = await start(m, teacher, v)
  posts.set(m.id, { ...m, content: "Changed original" })
  expect((await app.handle(click(button(reply)))).content).toContain("Source changed")
  expect(state().log).toHaveLength(0)
})
