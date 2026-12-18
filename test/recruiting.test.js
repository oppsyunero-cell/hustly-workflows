import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const preferences = { role: 'Design', time: 'Weeknights', want: 'Competitive' }

async function boot(t, port, seeded = false) {
  const base = 'http://127.0.0.1:' + port
  const processServer = spawn(process.execPath, ['server.js'], {
    env: {
      ...process.env,
      PORT: String(port),
      HOST: '127.0.0.1',
      DB_PATH: ':memory:',
      NODE_ENV: 'test',
      SMTP_HOST: '',
      SMTP_USER: '',
      SMTP_PASS: '',
      APP_ORIGIN: '',
      RENDER_EXTERNAL_URL: '',
      AI_MODE: 'simulated',
      SEED_DEMO: seeded ? '1' : '0',
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  t.after(() => processServer.kill())
  await Promise.race([
    once(processServer.stdout, 'data'),
    once(processServer, 'exit').then(() => {
      throw Error('Server startup failed')
    }),
  ])

  const session =
    (cookie = '') =>
    async (op, data, status = 200) => {
      const res = await fetch(base + '/api', {
        method: op ? 'POST' : 'GET',
        headers: { origin: base, cookie, 'content-type': 'application/json' },
        body: op ? JSON.stringify({ op, eid: 'green', ...data }) : undefined,
      })
      const snapshot = await res.json()
      assert.equal(res.status, status, op + ' ' + (snapshot.error || ''))
      return op === 'verify' ? session(res.headers.get('set-cookie').split(';')[0]) : snapshot
    }
  return async (name) => {
    if (!name) return session()
    const email = name + '@example.test'
    const { id, preview } = await session()('otp', { email })
    const call = await session()('verify', { email, id, code: preview })
    await call('profile', { name, tags: [] })
    return call
  }
}

test('Opt-in is per competition, private, reversible and separate from join requests', async (t) => {
  const account = await boot(t, 4411)
  const guest = await account(),
    captain = await account('captain'),
    member = await account('member')
  const other = await account('other')
  const {
    teams: [team],
  } = await captain('create', { name: 'North', public: true, preferences })
  await other('create', { eid: 'brand', name: 'Elsewhere' })
  const tid = team.id
  const optIn = { on: true, preferences }
  await guest('discover', optIn, 401)
  await captain('discover', optIn, 400)
  await member('discover', { on: true }, 400)
  await member('discover', { ...optIn, eid: 'shape' }, 400)
  await member('discover', { on: true, preferences: { ...preferences, email: 'test' } }, 400)
  assert.deepEqual((await member('discover', optIn)).discoverable, [
    { eid: 'green', ...preferences },
  ])
  for (const session of [guest, member, other]) {
    const snapshot = await session()
    assert.deepEqual(snapshot.candidates, [])
    assert.deepEqual(snapshot.invitations, [])
  }
  const { candidates } = await captain()
  assert.equal(candidates.length, 1)
  const [person] = candidates
  assert.deepEqual(person, {
    id: person.id,
    eid: 'green',
    name: 'member',
    role: 'Design',
    time: 'Weeknights',
    style: 'Competitive',
    bio: 'Prefers a competitive team.',
    simulated: false,
  })
  assert.equal(JSON.stringify(await captain()).includes('member@example.test'), false)
  const invite = { tid, candidate: person.id }
  await member('request', { tid, preferences })
  assert.deepEqual((await captain()).candidates, [])
  await captain('invite', invite, 400)
  await member('cancel', { tid })
  const pending = await captain('invite', invite)
  assert.deepEqual(pending.teams[0].invites, [{ id: person.id, name: 'member', simulated: false }])
  assert.deepEqual(pending.candidates, [])
  assert.equal(pending.teams[0].members.length, 1)
  await captain('invite', invite, 400)
  await captain('simulateInvite', invite, 403)
  await member('request', { tid, preferences }, 400)
  const received = await member()
  assert.deepEqual(received.invitations, [
    { tid, eid: 'green', name: 'North', captain: 'captain', size: 1 },
  ])
  assert.equal(JSON.stringify(received).includes(team.code), false)
  assert.equal(JSON.stringify(received).includes('captain@example.test'), false)
  await other('acceptInvite', { tid }, 400)
  await member('acceptInvite', { tid, eid: 'brand' }, 400)
  await captain('cancelInvite', invite)
  await member('acceptInvite', { tid }, 400)
  await captain('invite', invite)
  await member('declineInvite', { tid })
  assert.deepEqual((await captain()).candidates, [])
  await captain('invite', invite, 400)
  await member('discover', { on: false })
  await member('discover', optIn)
  const next = (await captain()).candidates[0]
  assert.notEqual(next.id, person.id)
  await captain('invite', invite, 400)
  await captain('invite', { tid, candidate: next.id })
  await member('discover', { on: false })
  assert.deepEqual((await captain()).teams[0].invites, [])
  await member('acceptInvite', { tid }, 400)
  await captain('invite', { tid, candidate: 'demo:green:0' }, 400)
})

test('Accepting joins only the selected team and retires competing invites for that event', async (t) => {
  const account = await boot(t, 4412)
  const a = await account('a'),
    b = await account('b'),
    c = await account('c')
  const recipient = await account('recipient'),
    waiting = await account('waiting')
  const team = (await a('create', { name: 'A' })).teams[0]
  const rival = (await b('create', { name: 'B', public: true, preferences })).teams[0]
  const third = (await c('create', { name: 'C', public: true, preferences })).teams[0]
  await recipient('discover', { on: true, preferences })
  await recipient('discover', { eid: 'brand', on: true, preferences })
  await recipient('request', { tid: third.id, preferences })
  const candidate = (await a()).candidates[0].id
  await a('invite', { tid: rival.id, candidate }, 403)
  await a('invite', { tid: team.id, candidate })
  await b('invite', { tid: rival.id, candidate })
  assert.equal((await recipient()).invitations.length, 2)
  const accepted = await recipient('acceptInvite', { tid: team.id })
  assert.deepEqual(accepted.invitations, [])
  assert.deepEqual(accepted.pending, [])
  assert.deepEqual(accepted.discoverable, [{ eid: 'brand', ...preferences }])
  assert.deepEqual(
    accepted.teams[0].members.map((m) => m.name),
    ['a', 'recipient'],
  )
  assert.equal(accepted.teams[0].code, undefined)
  assert.deepEqual((await b()).teams[0].invites, [])
  assert.deepEqual((await c()).teams[0].requests, [])
  await recipient('acceptInvite', { tid: rival.id }, 400)
  await waiting('discover', { on: true, preferences })
  const pending = { tid: team.id, candidate: (await a()).candidates[0].id }
  await recipient('invite', pending, 403)
  await a('invite', pending)
  assert.deepEqual((await recipient()).teams[0].invites, [])
  assert.deepEqual((await recipient()).candidates, [])
  await a('register', { roster: accepted.teams[0].members.map((m) => m.id) })
  assert.deepEqual((await waiting()).invitations, [])
  await waiting('acceptInvite', { tid: team.id }, 400)
  await a('invite', pending, 400)
})

test('Demo invites are pending until simulated, removable, isolated per team and capacity-safe', async (t) => {
  const account = await boot(t, 4413, true)
  const a = await account('first'),
    b = await account('second')
  const eid = 'market' // three seats
  const first = await a('create', { eid, name: 'First' })
  const tid = first.teams[0].id
  const second = await b('create', { eid, name: 'Second' })
  assert.equal(first.candidates.length, 15)
  assert.equal(new Set(first.candidates.map((p) => p.id)).size, 15)
  assert.equal(new Set(first.candidates.map((p) => p.bio)).size, 15)
  for (const role of ['Design', 'Coding', 'Research', 'Business', 'Pitching']) {
    const options = first.candidates.filter((p) => p.role === role)
    assert.equal(options.length, 3)
    assert.equal(new Set(options.map((p) => p.time)).size, 3)
    assert.equal(new Set(options.map((p) => p.style)).size, 3)
  }
  const person = first.candidates[0]
  const invite = { eid, tid, candidate: person.id }
  await a('invite', { ...invite, candidate: 'demo:green:0' }, 400)
  await a('simulateInvite', invite, 403)
  const pending = await a('invite', invite)
  assert.equal(pending.teams[0].members.length, 1)
  assert.deepEqual(pending.teams[0].invites, [
    { id: person.id, name: person.name, simulated: true },
  ])
  assert.equal(pending.candidates.length, 14)
  await b('simulateInvite', invite, 403)
  const accepted = await a('simulateInvite', invite)
  const added = accepted.teams[0].members[1]
  assert.equal(added.name, person.name)
  assert.equal(added.simulated, true)
  assert.equal(accepted.candidates.length, 14)
  await a('simulateInvite', invite, 403)
  await a('invite', invite, 400)
  await a('removeDemoMember', { eid, tid, uid: first.user.id }, 403)
  const otherInvite = { ...invite, tid: second.teams[0].id }
  await b('invite', otherInvite)
  const other = await b('simulateInvite', otherInvite)
  assert.notEqual(other.teams[0].members[1].id, added.id)
  await a('removeDemoMember', { eid, tid, uid: other.teams[0].members[1].id }, 403)
  const spare = { ...invite, candidate: first.candidates[1].id }
  const last = { ...invite, candidate: first.candidates[2].id }
  await a('invite', spare)
  await a('invite', last)
  const full = await a('simulateInvite', last)
  assert.equal(full.teams[0].members.length, 3)
  assert.deepEqual(full.teams[0].invites, [])
  assert.deepEqual(full.candidates, [])
  await a('simulateInvite', spare, 400)
  const open = await a('removeDemoMember', { eid, tid, uid: added.id })
  assert.equal(open.teams[0].members.length, 2)
  assert.equal(open.candidates.length, 14)
  await a('simulateInvite', spare, 403)
  assert.equal((await b()).teams[0].members.length, 2)
})

test('A private code takes precedence without listing a friend or reviving an old invitation', async (t) => {
  const account = await boot(t, 4414)
  const captain = await account('captain')
  const friend = await account('friend')
  const seeker = await account('seeker')
  const privateTeam = (await friend('create', { name: 'Friends' })).teams[0]
  const tid = (await captain('create', { name: 'Scouts' })).teams[0].id
  await seeker('discover', { on: true, preferences })
  const [{ id }] = (await captain()).candidates
  await seeker('discover', { on: true, preferences: { ...preferences, want: 'Coding' } })
  const [changed] = (await captain()).candidates
  assert.equal(changed.id, id)
  assert.equal(changed.style, 'Flexible')
  assert.match(changed.bio, /coding/)
  await captain('invite', { tid, candidate: id })
  const joined = await seeker('join', { code: privateTeam.code })
  assert.equal(joined.teams[0].id, privateTeam.id)
  assert.equal(joined.pool.length, 0)
  assert.deepEqual(joined.discoverable, [])
  assert.deepEqual(joined.invitations, [])
  await seeker('leave')
  assert.deepEqual((await captain()).candidates, [])
  assert.deepEqual((await captain()).teams[0].invites, [])
  await seeker('acceptInvite', { tid }, 400)
})
