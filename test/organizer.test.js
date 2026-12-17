import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { checks, normalize, total } from '../organizer.js'

async function boot(t, port, overrides = {}) {
  const base = 'http://127.0.0.1:' + port
  const child = spawn(process.execPath, ['server.js'], {
    env: {
      ...process.env,
      DB_PATH: ':memory:',
      PORT: String(port),
      NODE_ENV: 'test',
      SMTP_HOST: '',
      SMTP_USER: '',
      SMTP_PASS: '',
      APP_ORIGIN: '',
      AI_MODE: 'simulated',
      ANTHROPIC_API_KEY: '',
      ...overrides,
    },
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  t.after(() => child.kill())
  await Promise.race([
    once(child.stdout, 'data'),
    once(child, 'exit').then(() => {
      throw Error('Server startup failed')
    }),
  ])
  const api = async (body, cookie = '', status = 200, headers = {}) => {
    const r = await fetch(base + '/api', {
      method: body ? 'POST' : 'GET',
      headers: { origin: base, cookie, 'content-type': 'application/json', ...headers },
      body: body ? JSON.stringify(body) : undefined,
    })
    const data = await r.json()
    assert.equal(r.status, status, data.error || body?.op)
    return { ...data, cookie: r.headers.get('set-cookie')?.split(';')[0] }
  }
  const account = async (email) => {
    const { id, preview } = await api({ op: 'otp', email })
    const result = await api({ op: 'verify', email, id, code: preview })
    if (result.user.needsName)
      await api({ op: 'profile', name: email.split('@')[0], tags: [] }, result.cookie)
    return result
  }
  return { api, account }
}
const vn = (days) => {
  const d = new Date(Date.now() + 7 * 3600000 + days * 86400000)
  return [d.getUTCDate(), d.getUTCMonth() + 1, d.getUTCFullYear()].join('/')
}
const brief = `Saigon Climate Hack 2027
Cuộc thi dành cho sinh viên đại học tại Việt Nam, thi trực tuyến (online).
Đội 2-4 người. Hạn đăng ký ${vn(10)}. Nộp bài cuối cùng ${vn(20)}.
Giải thưởng 30 triệu đồng.`

test('Organizer drafts, publishes, answers questions and screens submissions', async (t) => {
  const { api, account } = await boot(t, 4371)
  const [org, student, mate, other] = await Promise.all(
    ['org', 'student', 'mate', 'other'].map((n) => account(n + '@example.test')),
  )
  assert.equal(org.ai, 'simulated')
  await api({ op: 'draft', brief: 'too short' }, org.cookie, 400)
  let s = await api({ op: 'draft', brief }, org.cookie)
  const l = s.listings[0]
  assert.equal(l.status, 'draft')
  assert.equal(l.draft.min, 2)
  assert.equal(l.draft.max, 4)
  assert.equal(l.draft.prize, 30000000)
  assert.equal(l.draft.currency, 'VND')
  assert.ok(l.draft.issues.some((i) => i.field === 'host'))
  assert.ok(l.checks.some((c) => c.field === 'host'))
  // Listings are private to their owner.
  assert.deepEqual((await api(null, student.cookie)).listings, [])
  await api({ op: 'listing', lid: l.id, draft: l.draft }, student.cookie, 404)
  await api({ op: 'publish', lid: l.id }, org.cookie, 400)
  // Weights not summing to 100 block publishing.
  const bad = { ...l.draft, host: 'Green Future Lab', judging: [{ criterion: 'Impact', weight: 90, description: '' }] }
  s = await api({ op: 'listing', lid: l.id, draft: bad }, org.cookie)
  assert.match(s.listings[0].checks[0].message, /90%/)
  await api({ op: 'publish', lid: l.id }, org.cookie, 400)
  const good = {
    ...l.draft,
    host: 'Green Future Lab',
    faq: [{ q: 'Can first-year students join the competition?', a: 'Yes, every university student in Vietnam can join.' }],
  }
  s = await api({ op: 'listing', lid: l.id, draft: good }, org.cookie)
  assert.deepEqual(s.listings[0].checks, [])
  await api({ op: 'revise', lid: l.id, note: 'Make teams 2-3' }, org.cookie)
  s = await api({ op: 'publish', lid: l.id }, org.cookie)
  const eid = s.listings[0].eid
  assert.equal(eid, 'L' + l.id)
  await api({ op: 'publish', lid: l.id }, org.cookie, 400)
  // A published listing cannot be saved into an invalid state.
  await api({ op: 'listing', lid: l.id, draft: { ...good, title: '' } }, org.cookie, 400)

  // Students see it in Explore and ask questions.
  const e = (await api(null, student.cookie)).events.find((x) => x.id === eid)
  assert.ok(e.org && e.art && e.details.judging.length)
  assert.equal(e.min, 2)
  assert.equal(e.currency, 'VND')
  s = await api({ op: 'ask', eid, q: 'Can first-year students join?' }, student.cookie)
  assert.equal(s.asked[0].by, 'ai')
  assert.equal(s.asked[0].escalated, false)
  assert.equal(s.asked[0].source_field, 'faq')
  assert.equal(s.asked[0].quote, good.faq[0].a)
  const cited = (await api(null, org.cookie)).listings[0].questions[0]
  assert.equal(cited.source_field, 'faq')
  assert.equal(cited.quote, good.faq[0].a)
  const nearMiss = await api({ op: 'ask', eid, q: 'Can students join remotely?' }, student.cookie)
  assert.equal(nearMiss.asked[0].escalated, true)
  s = await api({ op: 'ask', eid, q: 'Is there a mentor session?' }, student.cookie)
  assert.equal(s.asked[0].escalated, true)
  assert.equal(s.asked[0].a, null)
  assert.equal(s.asked[0].source_field, null)
  assert.equal(s.asked[0].quote, null)
  await api({ op: 'ask', eid: 'green', q: 'Hello there?' }, student.cookie, 400)
  const q = (await api(null, org.cookie)).listings[0].questions.find((x) => x.escalated)
  await api({ op: 'reply', lid: l.id, qid: q.id, a: 'Yes' }, student.cookie, 404)
  s = await api({ op: 'reply', lid: l.id, qid: q.id, a: 'Yes, on day 3.', faq: true }, org.cookie)
  assert.equal(s.listings[0].draft.faq.at(-1).a, 'Yes, on day 3.')
  await api({ op: 'listing', lid: l.id, draft: s.listings[0].draft }, org.cookie)
  s = await api({ op: 'reply', lid: l.id, qid: q.id, a: 'Day 4 instead.', faq: true }, org.cookie)
  assert.equal(s.listings[0].draft.faq.length, 2)
  assert.deepEqual(s.listings[0].draft.faq[1], { qid: q.id, q: q.q, a: 'Day 4 instead.' })
  assert.equal((await api(null, student.cookie)).asked[0].by, 'organizer')

  // Student team registers and submits; pitch is required for organizer listings.
  const team = (await api({ op: 'create', eid, name: 'Delta' }, student.cookie)).teams[0]
  await api({ op: 'join', eid, code: team.code }, mate.cookie)
  await api({ op: 'register', eid, roster: [student.user.id, mate.user.id] }, student.cookie)
  await api({ op: 'submit', eid, link: 'https://example.org/delta' }, student.cookie, 400)
  await api({ op: 'submit', eid, link: 'https://example.org/delta', pitch: 'We map heat islands with open satellite data and suggest tree planting spots.' }, student.cookie)

  await api({ op: 'samples', lid: l.id }, other.cookie, 404)
  s = await api({ op: 'samples', lid: l.id }, org.cookie)
  await api({ op: 'samples', lid: l.id }, org.cookie, 400)
  assert.equal(s.listings[0].entries.length, 7)
  s = await api({ op: 'screen', lid: l.id }, org.cookie)
  const entries = s.listings[0].entries
  assert.ok(s.listings[0].screened)
  assert.ok(entries.every((x) => x.review && x.review.scores.length === good.judging.length))
  assert.ok(entries.every((x) => x.review.total >= 0 && x.review.total <= 100))
  const injected = entries.find((x) => x.team === 'Mekong Minds')
  assert.ok(injected.review.flags.some((f) => /injection/i.test(f)))
  await api({ op: 'override', lid: l.id, tid: injected.tid, total: 101 }, org.cookie, 400)
  s = await api({ op: 'override', lid: l.id, tid: injected.tid, total: 10 }, org.cookie)
  assert.equal(s.listings[0].entries.find((x) => x.tid === injected.tid).review.override, 10)
  await api({ op: 'override', lid: l.id, tid: team.id, total: 50 }, student.cookie, 404)
  // Organizer data stays out of participants' snapshots.
  const seen = JSON.stringify(await api(null, student.cookie))
  assert.ok(!seen.includes('Mekong Minds'))

  await api({ op: 'override', lid: l.id, tid: team.id, total: 90 }, org.cookie)
  await api({ op: 'submit', eid, link: 'https://example.org/delta', pitch: 'Our new pitch includes a field trial.' }, student.cookie)
  const updated = (await api(null, org.cookie)).listings[0].entries
  assert.equal(updated.find((x) => x.tid === team.id).review, null)
  assert.equal(updated.find((x) => x.tid === injected.tid).review.override, 10)
})

test('Judging names must be unique and weighted rows must be named', () => {
  const errors = (judging) => checks(normalize({ judging }, ['Hackathon'])).filter((c) => c.field === 'judging')
  const impact = { criterion: 'Impact', weight: 100 }
  assert.ok(errors([impact, { criterion: ' ', weight: 10 }]).length)
  assert.ok(errors([impact, { criterion: ' impact ', weight: 0 }]).length)
  assert.deepEqual(errors([impact, { criterion: '', weight: 0 }]), [])
})

test('Deadlines must round-trip to the same calendar date', () => {
  const errors = (date) => checks(normalize({
    registration_deadline: date, submission_deadline: date,
  }, ['Hackathon']), 0).filter((c) => c.field.endsWith('_deadline'))
  assert.equal(errors('2030-02-30').length, 2)
  assert.deepEqual(errors('2032-02-29'), [])
})

test('A missing review is distinct from a scored zero', () => {
  const judging = [{ criterion: 'Impact', weight: 100 }]
  assert.equal(total(judging, []), null)
  assert.equal(total(judging, [{ criterion: 'Impact', score: 1 }]), 0)
})

test('Draft currency defaults to VND and simulation follows the brief', async (t) => {
  assert.equal(normalize({}, ['Hackathon']).currency, 'VND')
  const { api, account } = await boot(t, 4378)
  const { cookie } = await account('host@example.test')
  for (const currency of ['USD', 'VND']) {
    const brief = 'Student Hackathon\nĐội thắng cuộc nhận giải thưởng 5000 ' + currency
    const { draft } = (await api({ op: 'draft', brief }, cookie)).listings[0]
    assert.equal(draft.prize, 5000)
    assert.equal(draft.currency, currency)
  }
})

test('Only initial publication requires a future registration deadline', async (t) => {
  const { api, account } = await boot(t, 4372)
  const { cookie } = await account('host@example.test')
  const { id: lid, draft } = (await api({ op: 'draft', brief }, cookie)).listings[0]
  draft.host = 'Host'
  const past = { ...draft, registration_deadline: '2000-01-01' }
  await api({ op: 'listing', lid, draft: past }, cookie)
  await api({ op: 'publish', lid }, cookie, 400)
  await api({ op: 'listing', lid, draft }, cookie)
  await api({ op: 'publish', lid }, cookie)
  await api({ op: 'listing', lid, draft: past }, cookie)
  await api({ op: 'revise', lid, note: 'Review the summary' }, cookie)
  await api({ op: 'listing', lid, draft: { ...past, host: '' } }, cookie, 400)
  for (const change of [
    { registration_deadline: '2000-02-31' },
    { submission_deadline: '2030-01-01oops' },
    { submission_deadline: '1999-12-31' },
    { timeline: [{ label: 'Final', date: '2026-02-29' }] },
  ]) await api({ op: 'listing', lid, draft: { ...past, ...change } }, cookie, 400)
  assert.equal((await api(null, cookie)).listings[0].draft.submission_deadline, draft.submission_deadline)
})

test('Vietnamese rules flag quoted differences without changing or publishing the draft', async (t) => {
  const { api, account } = await boot(t, 4379)
  const { cookie } = await account('host@example.test')
  const { id: lid, draft } = (await api({ op: 'draft', brief }, cookie)).listings[0]
  // Historical comparison only. No publication depends on today's date.
  Object.assign(draft, {
    registration_deadline: '2026-12-31', submission_deadline: '2027-01-02', min: 3, max: 5,
  })
  await api({ op: 'listing', lid, draft }, cookie)
  const rules = 'Hạn đăng ký: 23:59 ngày 22/11/2026. Mỗi đội có tối thiểu 1 thành viên, không giới hạn số thành viên.'
  const op = { op: 'reconcile', lid, rules }
  await api(op, (await account('other@example.test')).cookie, 404)
  await api({ ...op, rules: ' ' }, cookie, 400)
  await api({ ...op, rules: 'x'.repeat(20001) }, cookie, 400)
  await api({ op: 'listing', lid, draft: { ...draft, rules: 'x'.repeat(20001) } }, cookie, 400)
  await api(op, cookie)
  const saved = (await api(null, cookie)).listings[0]
  assert.equal(saved.status, 'draft')
  assert.equal(saved.draft.rules, rules)
  const { conflicts } = saved.draft
  assert.equal(conflicts.length, 3)
  for (const c of conflicts) {
    assert.ok(c.rules_quote && rules.includes(c.rules_quote))
    assert.equal(c.listing_value, String(draft[c.field]))
    assert.equal(saved.draft[c.field], draft[c.field])
  }
  const values = Object.fromEntries(conflicts.map((c) => [c.field, c.rules_value]))
  assert.equal(values.registration_deadline, '2026-11-22')
  assert.equal(values.min, '1')
  assert.match(values.max, /unlimited|không giới hạn/i)
  // Apply one value, dismiss another. A client cannot fabricate findings.
  const keep = conflicts.find((c) => c.field === 'max')
  const edited = { ...saved.draft, min: 1, conflicts: [keep, { ...keep, rules_quote: 'invented' }] }
  const result = (await api({ op: 'listing', lid, draft: edited }, cookie)).listings[0]
  assert.deepEqual(result.draft.conflicts, [keep])
  assert.equal(result.draft.min, 1)
  const next = (await api({ ...op, rules: 'Hạn đăng ký 2026-12-31. Hạn nộp bài 2027-01-01. Đội 1–4 người.' }, cookie)).listings[0]
  assert.deepEqual(Object.fromEntries(next.draft.conflicts.map((c) => [c.field, c.rules_value])),
    { submission_deadline: '2027-01-01', max: '4' })
  const cleared = await api({ op: 'listing', lid, draft: { ...next.draft, rules: '' } }, cookie)
  assert.equal(cleared.listings[0].draft.conflicts.length, 0)
})

test('Sample teams respect the roster bounds, including solo and large teams', async (t) => {
  const { api, account } = await boot(t, 4373)
  const { cookie } = await account('host@example.test')
  for (const size of [5, 1]) {
    const { id: lid, draft } = (await api({ op: 'draft', brief }, cookie)).listings[0]
    await api({ op: 'listing', lid, draft: { ...draft, host: 'Host', min: size, max: size } }, cookie)
    await api({ op: 'publish', lid }, cookie)
    const s = await api({ op: 'samples', lid }, cookie)
    const entries = s.listings.find((l) => l.id === lid).entries
    assert.equal(entries.length, 6)
    for (const e of entries) assert.equal(new Set(e.members).size, size)
  }
})

test('Only changes to judging names or weights invalidate all reviews and overrides', async (t) => {
  const { api, account } = await boot(t, 4375, { SEED_DEMO: '1' })
  const { cookie, listings: [{ id: lid, draft }] } = await account('organizer@example.test')
  const save = async () => (await api({ op: 'listing', lid, draft }, cookie)).listings[0]
  for (const field of ['criterion', 'weight']) {
    const s = await api({ op: 'screen', lid }, cookie)
    await api({ op: 'override', lid, tid: s.listings[0].entries[0].tid, total: 0 }, cookie)
    const [a, b] = draft.judging
    a.description += ' More detail.'
    const kept = await save()
    assert.ok(kept.screened && kept.entries.every((e) => e.review))
    if (field === 'criterion') a.criterion += ' revised'
    else { a.weight++; b.weight-- }
    const cleared = await save()
    assert.equal(cleared.screened, null)
    assert.ok(cleared.entries.every((e) => e.review === null))
  }
})

async function mockLive(t, port) {
  const ai = createServer().listen(0, '127.0.0.1')
  t.after(() => ai.close())
  await once(ai, 'listening')
  const { api, account } = await boot(t, port, {
    SEED_DEMO: '1', AI_MODE: 'live', OPENAI_API_KEY: '', ANTHROPIC_API_KEY: 'local-test', ANTHROPIC_AUTH_TOKEN: '',
    ANTHROPIC_BASE_URL: 'http://127.0.0.1:' + ai.address().port,
  })
  const { cookie, listings: [listing] } = await account('organizer@example.test')
  async function respond(body, output, during, status = 200) {
    const request = once(ai, 'request', { signal: AbortSignal.timeout(5000) })
    const result = api({ lid: listing.id, ...body }, cookie, status)
    const [, res] = await request
    if (during) await during()
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(output) }] }))
    return (await result).listings?.[0]
  }
  return { api, account, cookie, listing, respond }
}

test('Live revisions enforce dates and AI evidence must match the saved source', async (t) => {
  const { api, cookie, listing, respond } = await mockLive(t, 4380)
  const { id: lid, eid, draft } = listing
  const revise = { op: 'revise', note: 'Review dates' }
  await respond(revise, { ...draft, submission_deadline: '2000-01-01' }, null, 400)
  await respond(revise, { ...draft, timeline: [{ label: 'Round', date: '2027-13-01', detail: '' }] }, null, 400)
  const rules = 'Teams may include\n  students from different schools.'
  const conflict = { field: 'eligibility', listing_value: 'Students', rules_value: 'Mixed teams',
    rules_quote: 'Teams may include students from different schools.', note: 'Check eligibility.' }
  const compare = { op: 'reconcile', rules }
  const output = { conflicts: [conflict, { ...conflict, rules_quote: 'invented' }, { ...conflict, rules_quote: ' ' }] }
  const checked = await respond(compare, output)
  assert.equal(checked.draft.conflicts.length, 1)
  const revised = await respond(revise, draft)
  assert.equal(revised.draft.rules, rules)
  assert.deepEqual(revised.draft.conflicts, checked.draft.conflicts)
  const ask = { op: 'ask', eid, q: 'Can students from different schools team up?' }
  const answer = { found: true, answer: 'Yes.', source_field: 'rules', quote: conflict.rules_quote }
  for (const quote of ['', 'students from the same school', conflict.note]) {
    const [q] = (await respond(ask, { ...answer, quote })).questions
    assert.ok(q.escalated)
    assert.equal(q.a, null)
    assert.equal(q.quote, null)
  }
  const [q] = (await respond(ask, answer)).questions
  assert.equal(q.source_field, 'rules')
  assert.equal(q.quote, answer.quote)
  assert.equal(q.a, answer.answer)
  const reply = await api({ op: 'reply', lid, qid: q.id, a: 'Confirmed.' }, cookie)
  assert.equal(reply.asked[0].quote, null)
  assert.equal(reply.asked[0].source_field, null)
  const faqAnswer = { ...answer, source_field: 'faq', quote: draft.faq[0].a }
  const faqAsk = { ...ask, q: draft.faq[0].q }
  const supported = await respond(faqAsk, faqAnswer)
  assert.equal(supported.questions[0].quote, faqAnswer.quote)
  const stale = await respond(faqAsk, faqAnswer, async () => {
    await api({ op: 'listing', lid, draft: { ...revised.draft, faq: [] } }, cookie)
  })
  assert.equal(stale.questions[0].escalated, true)
  assert.equal(stale.questions[0].quote, null)
  await respond(compare, output, async () => {
    await api({ op: 'listing', lid, draft: { ...revised.draft, host: 'New host' } }, cookie)
  }, 409)
})

test('Screening skips changed pitches, flags missing reviews and respects revised judging', async (t) => {
  const { api, account, cookie, listing, respond } = await mockLive(t, 4376)
  const { id: lid, eid, entries } = listing
  const captain = await account('sample1-0-0@example.test')
  const screened = await respond({ op: 'screen' }, { entries: [] }, async () => {
    await api({ op: 'submit', eid, link: entries[0].link, pitch: 'A new pitch while AI is working.' }, captain.cookie)
  })
  const review = (tid) => screened.entries.find((e) => e.tid === tid).review
  assert.equal(review(entries[0].tid), null)
  assert.equal(review(entries[1].tid).total, null)
  assert.ok(review(entries[1].tid).flags.length)
  const asked = await respond({ op: 'ask', eid, q: 'Is lunch provided?' }, { found: false, answer: '', source_field: '', quote: '' })
  const qid = asked.questions[0].id
  const { listings: [{ draft }] } = await api({ op: 'reply', lid, qid, a: 'Yes.', faq: true }, cookie)
  draft.judging[0].criterion = 'Revised criterion'
  const revised = await respond({ op: 'revise', note: 'Rename the first criterion' }, draft)
  assert.equal(revised.screened, null)
  assert.ok(revised.entries.every((e) => e.review === null))
  assert.equal(revised.draft.faq.at(-1).qid, qid)

  await respond({ op: 'screen' }, { entries: [] }, async () => {
    draft.judging[0].criterion = 'Another criterion'
    await api({ op: 'listing', lid, draft }, cookie)
  }, 409)
  const fresh = (await api(null, cookie)).listings[0]
  assert.equal(fresh.screened, null)
  assert.ok(fresh.entries.every((e) => e.review === null))
})

test('OTP rate limiting uses the address appended by the trusted proxy', async (t) => {
  const { api } = await boot(t, 4377, { TRUST_PROXY: '1' })
  const otp = (i, ip, status) => api({ op: 'otp', email: i + '@example.test' }, '', status, {
    'x-forwarded-for': '192.0.2.' + i + ', ' + ip,
  })
  for (let i = 1; i <= 40; i++) await otp(i, '198.51.100.1', 200)
  await otp(41, '198.51.100.1', 429)
  await otp(42, '198.51.100.2', 200)
})

test('Owners see confirmed rosters before submissions, including solo, without disclosing private data', async (t) => {
  const { api, account } = await boot(t, 4386)
  const [host, captain, mate, solo, stranger] = await Promise.all(
    ['Host', 'Mira', 'Minh', 'An', 'Noah'].map((n) => account(n + '@example.test')),
  )
  const { id: lid, draft } = (await api({ op: 'draft', brief }, host.cookie)).listings[0]
  Object.assign(draft, { host: 'Club', min: 1 })
  await api({ op: 'listing', lid, draft }, host.cookie)
  const { eid } = (await api({ op: 'publish', lid }, host.cookie)).listings[0]
  const listing = async () => (await api(null, host.cookie)).listings[0]
  const team = (await api({ op: 'create', eid, name: 'Studio' }, captain.cookie)).teams[0]
  await api({ op: 'join', eid, code: team.code }, mate.cookie)
  assert.deepEqual((await listing()).registrations, [])
  const roster = [captain.user.id, mate.user.id]
  const receipt = (await api({ op: 'register', eid, roster }, captain.cookie)).teams[0]
  const confirmed = await listing()
  assert.deepEqual(confirmed.entries, [])
  assert.deepEqual(confirmed.registrations, [{
    tid: team.id, team: 'Studio', solo: false, registered: receipt.registered, submitted: null,
    members: [{ name: 'Mira', captain: true }, { name: 'Minh', captain: false }],
  }])
  for (const user of [captain, mate, stranger, { cookie: '' }]) {
    assert.deepEqual((await api(null, user.cookie)).listings, [])
  }
  await api({ op: 'solo', eid }, solo.cookie)
  await api({ op: 'submit', eid, link: 'https://example.test/one', pitch: 'Our first working example for review.' }, captain.cookie)
  const current = await listing()
  assert.equal(current.registrations.length, 2)
  assert.equal(current.registrations.find((r) => r.solo).members[0].name, 'An')
  assert.ok(current.registrations.find((r) => r.tid === team.id).submitted)
  assert.equal(current.entries.length, 1)
  await api({ op: 'samples', lid }, host.cookie)
  assert.equal((await listing()).registrations.length, 2, 'Sample entries must not inflate counts')
})

test('Published size edits cannot strand drafts or invalidate locked rosters', async (t) => {
  const { api, account } = await boot(t, 4387)
  const host = await account('host@example.test')
  const captain = await account('lead@example.test')
  const mate = await account('mate@example.test')
  const { id: lid, draft } = (await api({ op: 'draft', brief }, host.cookie)).listings[0]
  draft.host = 'Club'
  const edit = (changes, status = 200) =>
    api({ op: 'listing', lid, draft: { ...draft, ...changes } }, host.cookie, status)
  await edit({})
  const { eid } = (await api({ op: 'publish', lid }, host.cookie)).listings[0]
  const team = (await api({ op: 'create', eid, name: 'Original', public: true }, captain.cookie)).teams[0]
  await edit({ min: 1, max: 1 }, 409)
  await api({ op: 'request', eid, tid: team.id }, mate.cookie)
  await api({ op: 'accept', eid, uid: mate.user.id }, captain.cookie)
  await api({ op: 'register', eid, roster: [captain.user.id, mate.user.id] }, captain.cookie)
  await edit({ min: 3 }, 409)
  await edit({ max: 3 })
  assert.ok((await api(null, mate.cookie)).teams[0].registered)
})
