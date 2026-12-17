import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { inbox } from './inbox.js'
import { once } from 'node:events'
async function boot(t, port, overrides = {}) {
  const base = 'http://127.0.0.1:' + port
  const env = {
    ...process.env,
    DB_PATH: ':memory:',
    PORT: String(port),
    NODE_ENV: 'test',
    SMTP_HOST: '',
    SMTP_USER: '',
    SMTP_PASS: '',
    APP_ORIGIN: '',
    ...overrides,
  }
  const child = spawn(process.execPath, ['server.js'], {
    env,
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
  return async (body, cookie = '', status = 200) => {
    const r = await fetch(base + '/api', {
      method: body ? 'POST' : 'GET',
      headers: { origin: base, cookie, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
    const data = await r.json()
    assert.equal(r.status, status, data.error || body?.op)
    return { ...data, cookie: r.headers.get('set-cookie')?.split(';')[0] }
  }
}
test('OTP verification, resend limit, invalidation and session revocation', async (t) => {
  const api = await boot(t, 4361),
    email = 'a@example.test'
  await api({ op: 'save', eid: 'green', on: true }, '', 401)
  const { id, preview } = await api({ op: 'otp', email: ' A@Example.test ' })
  await api({ op: 'otp', email }, '', 429)
  const verify = { op: 'verify', id, email, code: preview }
  await api({ ...verify, email: 'b@example.test' }, '', 400)
  await api({ ...verify, code: 'bad' }, '', 400)
  const { cookie, user } = await api(verify)
  assert.equal(user.email, email)
  assert.equal(user.phone, null)
  await api(verify, '', 400)
  await api({ op: 'logout' }, cookie)
  assert.equal((await api(null, cookie)).user, null)
  const other = await api({ op: 'otp', email: 'c@example.test' })
  for (let i = 0; i < 5; i++)
    await api(
      { ...verify, id: other.id, email: 'c@example.test', code: 'bad' },
      '',
      400,
    )
  await api(
    { ...verify, id: other.id, email: 'c@example.test', code: other.preview },
    '',
    400,
  )
})
test('Demo phone OTP shares resend limits, codes and accounts across Vietnamese formats', async (t) => {
  const api = await boot(t, 4364)
  const local = '0912345678',
    phone = '+84912345678'
  const first = await api({ op: 'otp', phone: local })
  assert.match(first.preview, /^\d{6}$/)
  await api({ op: 'otp', phone }, '', 429)
  const verify = { op: 'verify', phone, id: first.id, code: first.preview }
  const { user, cookie } = await api(verify)
  assert.equal(user.phone, phone)
  assert.equal(user.email, null)
  assert.match(user.name, /^Member [0-9a-f]{4}$/)
  assert.deepEqual((await api(null, cookie)).user, user)
  await api({ ...verify, phone: local }, '', 400)

  const second = await api({ op: 'otp', phone })
  const again = await api({
    op: 'verify',
    phone: local,
    id: second.id,
    code: second.preview,
  })
  assert.equal(again.user.id, user.id)

  const other = await api({ op: 'otp', phone: '02412345678' })
  const result = await api({
    op: 'verify',
    phone: '+842412345678',
    id: other.id,
    code: other.preview,
  })
  assert.notEqual(result.user.id, user.id)
})
test('OTP and verification require exactly one valid email or phone', async (t) => {
  const api = await boot(t, 4365)
  const email = 'member@example.test',
    phone = '0912345678'
  for (const op of ['otp', 'verify']) {
    for (const fields of [{}, { email, phone }, { email, phone: '' }]) {
      const result = await api({ op, ...fields }, '', 400)
      assert.match(result.error, /exactly one/i)
    }
    for (const invalid of [
      '',
      '091234567',
      '+8491234567890',
      '912345678',
      '+84912x45678',
      '+840912345678',
      [phone],
    ]) {
      const result = await api({ op, phone: invalid }, '', 400)
      assert.match(result.error, /phone number/i)
    }
  }
})
test('SMTP mode rejects phone requests and verification', async (t) => {
  const api = await boot(t, 4366, {
    SMTP_HOST: 'localhost',
    MAIL_FROM: 'test@hustly.example',
  })
  for (const op of ['otp', 'verify']) {
    const result = await api({ op, phone: '0912345678' }, '', 400)
    assert.equal(result.error, 'SMS sign-in is not available yet.')
  }
})
test('Roster invariants, isolation, invitation, approval, submission and event ownership', async (t) => {
  const api = await boot(t, 4362)
  async function account(email) {
    const { id, preview } = await api({ op: 'otp', email })
    const a = await api({ op: 'verify', email, id, code: preview })
    await api({ op: 'profile', name: email.split('@')[0], tags: [] }, a.cookie)
    return a
  }
  const [a, b, c] = await Promise.all(
    ['captain', 'second', 'outsider'].map((n) => account(n + '@example.test')),
  )
  const call = (account, op, data = {}, status) =>
    api({ op, eid: 'green', ...data }, account.cookie, status)
  await call(a, 'save', { on: true })
  assert.deepEqual((await api(null, c.cookie)).saved, [])
  await call(a, 'profile', { name: 'Demo', tags: ['Design'] })
  const draft = (await call(a, 'create', { name: 'North', public: true }))
    .teams[0]
  assert.equal(draft.registered, null)
  assert.ok(!JSON.stringify(await api(null, c.cookie)).includes(draft.code))
  await call(a, 'register', { roster: [a.user.id] }, 400)
  await call(b, 'join', { eid: 'brand', code: draft.code }, 400)
  await call(b, 'join', { code: draft.code })
  await call(b, 'join', { code: draft.code }, 400)
  await call(b, 'register', {}, 403)
  await call(b, 'leave')
  await call(b, 'request', { tid: draft.id })
  assert.equal((await api(null, a.cookie)).teams[0].requests[0].id, b.user.id)
  await call(a, 'accept', { uid: b.user.id })
  await call(a, 'register', { roster: [a.user.id] }, 400)
  const reg = await call(a, 'register', { roster: [a.user.id, b.user.id] })
  assert.ok(reg.teams[0].registered)
  const visible = await api(null, b.cookie)
  assert.equal(visible.teams[0].registered, reg.teams[0].registered)
  assert.deepEqual(visible.saved, [])
  assert.deepEqual(visible.pending, [])
  await call(c, 'join', { code: draft.code }, 400)
  await call(b, 'leave', {}, 400)
  await call(b, 'submit', { link: 'https://example.org' }, 400)
  await call(a, 'submit', { link: 'javascript:void(0)' }, 400)
  await call(a, 'submit', { link: 'https://example.org' })
  assert.equal(
    (await api(null, b.cookie)).teams[0].entry,
    'https://example.org',
  )
  assert.deepEqual((await api(null, c.cookie)).teams, [])
  await call(c, 'solo', { eid: 'mit' }, 400)
  await call(c, 'solo', { eid: 'green' }, 400)
  await call(c, 'solo', { eid: 'shape' })
  await call(c, 'solo', { eid: 'shape' }, 400)
  assert.deepEqual(
    (await api(null, c.cookie)).teams.map((t) => t.eid),
    ['shape'],
  )
})
test('SMTP STARTTLS to a local inbox, verify delivered code with no preview', async (t) => {
  const mail = await inbox(t)
  const api = await boot(t, 4363, mail.env)
  const email = 'reader@example.test'
  const { preview, id } = await api({ op: 'otp', email })
  assert.equal(preview, undefined)
  const message = mail.messages.get(email)
  assert.ok(message)
  const code = message.match(/Enter (\d{6})/)[1]
  assert.equal((await api({ op: 'verify', email, id, code })).user.email, email)
})

test('Verified accounts finish setup once and keep identity, profile and entries on return', async (t) => {
  const api = await boot(t, 4367)
  const login = async (email) => {
    const otp = await api({ op: 'otp', email })
    return api({ op: 'verify', email, id: otp.id, code: otp.preview })
  }
  const first = await login('Ada@Example.test')
  assert.equal(first.user.needsName, true)
  await api({ op: 'solo', eid: 'shape' }, first.cookie, 403)
  await api({ op: 'profile', name: '  ', tags: [] }, first.cookie, 400)
  const named = await api(
    { op: 'profile', name: '  Ada Tran ', tags: ['Design'] },
    first.cookie,
  )
  assert.equal(named.user.needsName, false)
  assert.equal(named.user.name, 'Ada Tran')
  const solo = await api({ op: 'solo', eid: 'shape' }, first.cookie)
  await api({ op: 'logout' }, first.cookie)
  const again = await login('ada@example.test')
  assert.deepEqual(again.user, named.user)
  assert.equal(again.teams[0].id, solo.teams[0].id)
})

test('Production fails closed on demo authentication, sample seeding or volatile storage', () => {
  const env = {
    ...process.env,
    NODE_ENV: 'production',
    APP_ORIGIN: 'https://test.example',
    PORT: '4389',
    SMTP_HOST: '127.0.0.1',
    MAIL_FROM: 'host@example.test',
    DB_PATH: ':memory:',
    SEED_DEMO: '',
    PUBLIC_DEMO: '',
  }
  for (const [overrides, message] of [
    [{ SMTP_HOST: '', PUBLIC_DEMO: '1' }, /SMTP|demo/i],
    [{ SEED_DEMO: '1' }, /seed|sample|demo/i],
    [{ DB_PATH: '' }, /DB_PATH/],
    [{ DB_PATH: ':memory:' }, /DB_PATH/],
  ]) {
    const child = spawnSync(process.execPath, ['server.js'], {
      env: { ...env, ...overrides },
      timeout: 1800,
      encoding: 'utf8',
    })
    assert.equal(
      child.status,
      1,
      'Unsafe production settings must prevent startup',
    )
    assert.match(child.stderr, message)
  }
})

test('Live updates notify members on commit without sending account or roster data', async (t) => {
  const api = await boot(t, 4368)
  const updates = 'http://127.0.0.1:4368/api/updates'
  const watch = (cookie) =>
    fetch(updates, { headers: { cookie }, signal: AbortSignal.timeout(5000) })
  assert.equal((await watch('')).status, 401)
  async function signup(name) {
    const email = name + '@example.test'
    const { id, preview } = await api({ op: 'otp', email })
    const account = await api({ op: 'verify', email, id, code: preview })
    await api({ op: 'profile', name, tags: [] }, account.cookie)
    return account
  }
  const captain = await signup('lead')
  const member = await signup('mate')
  const secondTeam = await signup('second')
  const eid = 'green'
  await api({ op: 'create', eid, name: 'Another team' }, secondTeam.cookie)
  const created = await api(
    { op: 'create', eid, name: 'Studio' },
    captain.cookie,
  )
  await api({ op: 'join', eid, code: created.teams[0].code }, member.cookie)
  const live = await watch(member.cookie)
  const unrelated = (await watch(secondTeam.cookie)).body
    .pipeThrough(new TextDecoderStream())
    .getReader()
  t.after(() => unrelated.cancel())
  assert.match(live.headers.get('content-type'), /text\/event-stream/)
  const reader = live.body.pipeThrough(new TextDecoderStream()).getReader()
  t.after(() => reader.cancel())
  await api(
    { op: 'register', eid, roster: [captain.user.id, member.user.id] },
    captain.cookie,
  )
  let messages = ''
  while (!messages.includes('data: ')) {
    const next = await reader.read()
    assert.equal(next.done, false)
    messages += next.value
  }
  assert.equal(
    messages.split('\n').find((s) => s.startsWith('data: ')),
    'data: sync',
  )
  assert.ok((await api(null, member.cookie)).teams[0].registered)
  // Logging out terminates the stream with one final sync. No other team's
  // registration should have triggered a refresh for this session.
  await api({ op: 'logout' }, secondTeam.cookie)
  let data = ''
  for (;;) {
    const next = await unrelated.read()
    if (next.done) break
    data += next.value
  }
  assert.equal(data.split('data: sync').length - 1, 1)
})

test('A verified service will not open a sandbox as its account database', async (t) => {
  const mail = await inbox(t)
  const DB_PATH = join(mail.temp, 'sandbox.sqlite')
  const demo = await boot(t, 4369, { DB_PATH })
  assert.equal((await demo()).demo, true)
  const attempt = spawnSync(process.execPath, ['server.js'], {
    env: {
      ...process.env,
      ...mail.env,
      NODE_ENV: 'production',
      DB_PATH,
      PORT: '4391',
      APP_ORIGIN: 'https://example.test',
      PUBLIC_DEMO: '',
      SEED_DEMO: '',
    },
    timeout: 2500,
    encoding: 'utf8',
  })
  assert.equal(attempt.status, 1)
  assert.match(attempt.stderr, /separate DB_PATH/)
})
