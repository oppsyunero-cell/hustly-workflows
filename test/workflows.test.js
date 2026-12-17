import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { SMTPServer } from 'smtp-server'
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
    return api({ op: 'verify', email, id, code: preview })
  }
  const [a, b, c] = await Promise.all(
    ['captain', 'second', 'outsider'].map((n) => account(n + '@example.test')),
  )
  const call = (account, op, data = {}, status) =>
    api({ op, eid: 'green', ...data }, account.cookie, status)
  await call(a, 'save', { on: true })
  assert.deepEqual((await api(null, c.cookie)).saved, [])
  await call(a, 'profile', { name: 'Demo', tags: ['Design'] })
  const preferences = { role: 'Coding', time: 'Weekends', want: 'Design' }
  const draft = (
    await call(a, 'create', { name: 'North', public: true, preferences })
  ).teams[0]
  assert.equal(draft.registered, null)
  assert.ok(!JSON.stringify(await api(null, c.cookie)).includes(draft.code))
  await call(a, 'register', { roster: [a.user.id] }, 400)
  await call(b, 'join', { eid: 'brand', code: draft.code }, 400)
  await call(b, 'join', { code: draft.code })
  await call(b, 'join', { code: draft.code }, 400)
  await call(b, 'register', {}, 403)
  await call(b, 'leave')
  await call(b, 'request', { tid: draft.id }, 400)
  await call(b, 'request', { tid: draft.id, preferences })
  await call(b, 'simulateApproval', { tid: draft.id }, 403)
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
  const { generate } = await import('selfsigned')
  const temp = mkdtempSync(join(tmpdir(), 'hustly-mail-'))
  const key = join(temp, 'key.pem'),
    cert = join(temp, 'cert.pem')
  t.after(() => rmSync(temp, { force: true, recursive: true }))
  const pair = await generate([{ name: 'commonName', value: 'localhost' }], {
    keySize: 2048,
    extensions: [
      { name: 'basicConstraints', cA: true },
      {
        name: 'subjectAltName',
        altNames: [
          { type: 2, value: 'localhost' },
          { type: 7, ip: '127.0.0.1' },
        ],
      },
    ],
  })
  writeFileSync(key, pair.private)
  writeFileSync(cert, pair.cert)
  let message = '',
    recipient
  const server = new SMTPServer({
    key: readFileSync(key),
    cert: readFileSync(cert),
    disabledCommands: ['AUTH'],
    hideSTARTTLS: false,
    disableReverseLookup: true,
    onData(stream, session, cb) {
      assert.ok(session.secure)
      recipient = session.envelope.rcptTo[0].address
      stream.on('data', (chunk) => (message += chunk))
      stream.on('end', cb)
    },
  })
  await new Promise((ok) => server.listen(4374, '127.0.0.1', ok))
  t.after(() => server.close())
  const api = await boot(t, 4363, {
    SMTP_HOST: 'localhost',
    SMTP_PORT: '4374',
    MAIL_FROM: 'test@hustly.example',
    NODE_EXTRA_CA_CERTS: cert,
  })
  const email = 'reader@example.test'
  const { preview, id } = await api({ op: 'otp', email })
  assert.equal(preview, undefined)
  assert.equal(recipient, email)
  const code = message.match(/Enter (\d{6})/)[1]
  assert.equal((await api({ op: 'verify', email, id, code })).user.email, email)
})

test('Public matches share only selected preferences and simulated approvals stay isolated', async (t) => {
  const api = await boot(t, 4396, { SEED_DEMO: '1', AI_MODE: 'simulated' })
  async function account(email) {
    const { id, preview } = await api({ op: 'otp', email })
    return api({ op: 'verify', email, id, code: preview })
  }
  const a = await account('seeker@example.test')
  const b = await account('peer@example.test')
  const sample = a.pool.find((t) => t.name === 'Canopy Lab')
  assert.equal(sample.info.people[0].name, 'Mai Tran')
  assert.equal(sample.size, 2)
  assert.equal(a.pool.filter((t) => t.simulated).length, 19)
  assert.equal(
    a.pool.reduce((sum, t) => sum + t.size, 0),
    38,
  )
  const preferences = {
    role: 'Design',
    time: 'Weekends',
    want: 'Beginner-friendly',
  }
  const request = { op: 'request', tid: sample.id, eid: 'green', preferences }
  const approve = { op: 'simulateApproval', tid: sample.id, eid: 'green' }
  await api(approve, a.cookie, 403)
  await api(
    {
      ...request,
      preferences: { ...preferences, privateText: 'do not share' },
    },
    a.cookie,
    400,
  )
  const pending = await api(request, a.cookie)
  assert.equal(pending.pending[0].simulated, true)
  assert.equal(pending.teams.length, 0)
  await api(approve, b.cookie, 403)
  await api({ ...approve, eid: 'capital' }, a.cookie, 403)
  const joined = await api(approve, a.cookie)
  assert.equal(joined.teams[0].members.length, 3)
  assert.equal(joined.pending.length, 0)
  assert.equal(joined.teams[0].code, undefined)
  await api(approve, a.cookie, 403)
  await api(request, b.cookie)
  const second = await api(approve, b.cookie)
  assert.notEqual(second.teams[0].id, joined.teams[0].id)
  assert.ok(!second.teams[0].members.some((m) => m.id === a.user.id))
  await api({ op: 'leave', eid: 'green' }, a.cookie)
  await api({ op: 'leave', eid: 'green' }, b.cookie)
  const created = await api(
    {
      op: 'create',
      name: 'Real team',
      public: true,
      eid: 'green',
      preferences,
    },
    a.cookie,
  )
  const tid = created.teams[0].id
  await api({ ...request, tid }, b.cookie)
  await api({ ...approve, tid }, b.cookie, 403)
  const captain = await api(null, a.cookie)
  assert.deepEqual(captain.teams[0].requests[0].preferences, preferences)
  assert.ok(!JSON.stringify((await api(null)).pool).includes(b.user.name))
  const accepted = await api(
    { op: 'accept', eid: 'green', uid: b.user.id },
    a.cookie,
  )
  assert.equal(accepted.teams[0].members.length, 2)
})
