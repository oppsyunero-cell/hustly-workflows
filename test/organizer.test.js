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
    return api({ op: 'verify', email, id, code: preview })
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
  s = await api({ op: 'ask', eid, q: 'Is there a mentor session?' }, student.cookie)
  assert.equal(s.asked[0].escalated, true)
  assert.equal(s.asked[0].a, null)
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

test('Screening skips changed pitches, flags missing reviews and respects revised judging', async (t) => {
  const ai = createServer().listen(0, '127.0.0.1')
  t.after(() => ai.close())
  await once(ai, 'listening')
  const { api, account } = await boot(t, 4376, {
    SEED_DEMO: '1', AI_MODE: 'live', ANTHROPIC_API_KEY: 'local-test', ANTHROPIC_AUTH_TOKEN: '',
    ANTHROPIC_BASE_URL: 'http://127.0.0.1:' + ai.address().port,
  })
  const { cookie, listings: [{ id: lid, eid, entries }] } = await account('organizer@example.test')
  const captain = await account('sample1-0-0@example.test')
  async function respond(body, output, during, status = 200) {
    const request = once(ai, 'request', { signal: AbortSignal.timeout(5000) })
    const result = api({ lid, ...body }, cookie, status)
    const [, res] = await request
    if (during) await during()
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(output) }] }))
    return (await result).listings?.[0]
  }
  const screened = await respond({ op: 'screen' }, { entries: [] }, async () => {
    await api({ op: 'submit', eid, link: entries[0].link, pitch: 'A new pitch while AI is working.' }, captain.cookie)
  })
  const review = (tid) => screened.entries.find((e) => e.tid === tid).review
  assert.equal(review(entries[0].tid), null)
  assert.equal(review(entries[1].tid).total, null)
  assert.ok(review(entries[1].tid).flags.length)
  const asked = await respond({ op: 'ask', eid, q: 'Is lunch provided?' }, { found: false, answer: '' })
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
