import test from 'node:test'
import assert from 'node:assert/strict'
import { advancePairing, teamReply, rankTeams } from '../teaming.js'

const controls = new Set(['Create team', 'Join a team'])
const event = {
  id: 'green',
  title: 'GreenTech Hackathon',
  max: 5,
  closes: Date.now() + 86400000,
}
const reply = (message) => teamReply(message, event, controls)
const next = (state, message) => advancePairing(state, message, event, controls)

test('Private invitations and prearranged teams bypass matching, including mid-interview', () => {
  for (const q of [
    'I want to team up with friends outside of Hustly',
    'Form a team with my classmates',
    'Team up with people I know',
    'My friends and I want to team up without an invite code',
  ]) {
    assert.equal(reply(q).target, 'Create team')
    assert.equal(reply(q).pairing, undefined)
  }
  for (const q of [
    'My friend sent me a code',
    'I have an invite code',
    'Join my friend’s team',
    'I have a code',
  ]) {
    assert.equal(reply(q).target, 'Join a team')
  }
  const ambiguous = reply('I want to team up')
  assert.equal(ambiguous.pairing.stage, 'intent')
  assert.equal(
    next(ambiguous.pairing, 'Team up with friends').target,
    'Create team',
  )
  const seeking = next(ambiguous.pairing, 'Find new teammates')
  assert.equal(
    next(seeking.pairing, 'I already have an invite code').target,
    'Join a team',
  )
  assert.equal(reply('How do I register my team?'), undefined)
  assert.equal(reply('Find no code events'), undefined)
  assert.equal(reply('I want to join a team without a code').pairing.stage, 'role')
})

test('Matching asks role, schedule and expectations and ranks only eligible public openings', () => {
  const first = reply('I don’t have a team and need teammates')
  assert.equal(first.pairing.stage, 'role')
  const second = next(first.pairing, 'I work in Figma')
  assert.equal(second.pairing.stage, 'time')
  const third = next(second.pairing, 'Saturday afternoons')
  assert.equal(third.pairing.stage, 'want')
  const { pairing } = next(third.pairing, 'I need someone who can program')
  assert.equal(pairing.stage, 'ready')
  assert.equal(pairing.want, 'Coding')
  const pool = Array.from({ length: 7 }, (_, id) => ({
    id,
    eid: 'green',
    size: 2,
    info: { time: 'Weekdays', need: 'Research' },
  }))
  pool[1].size = 5
  pool[2].eid = 'other'
  pool[6].info = {
    time: 'Weekends',
    need: 'Design',
    people: [{ role: 'Coding' }],
  }
  const ranked = rankTeams(pairing, pool, [event], [], [{ id: 0 }])
  assert.deepEqual(
    ranked.map((t) => t.id),
    [6, 3, 4],
  )
  assert.deepEqual(ranked[0].reasons, ['Weekends', 'Needs design', 'Coding'])
  assert.deepEqual(
    rankTeams(pairing, pool, [event], [{ eid: 'green' }], []),
    [],
  )
  assert.deepEqual(
    rankTeams(pairing, pool, [{ ...event, closes: 0 }], [], []),
    [],
  )
})
