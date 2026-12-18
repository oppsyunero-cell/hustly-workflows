import test from 'node:test'
import assert from 'node:assert/strict'
import { advancePairing, startPairing, teamIntent, teamReply } from '../teaming.js'
import { advanceRecruit, rankCandidates, recruitable, recruitReply } from '../recruiting-guide.js'

const controls = new Set(['Copy', 'Find members', 'Register team'])
const fixture = () => ({
  user: { id: 1 },
  events: [{ id: 'pulse', title: 'Code the City', closes: Date.now() + 86400000, max: 4 }],
  teams: [{ id: 8, eid: 'pulse', name: 'City lab', owner: 1, members: [{ id: 1 }], invites: [] }],
  candidates: [
    { id: 'a', role: 'Pitching', time: 'Weekends', style: 'Competitive' },
    { id: 'b', role: 'Design', time: 'Weeknights', style: 'Regular check-ins' },
    { id: 'c', role: 'Design', time: 'Daytime', style: 'Competitive' },
    { id: 'd', role: 'Design', time: 'Weekends', style: 'Competitive' },
  ].map((person) => ({ ...person, eid: 'pulse', name: person.id })),
})

test('Captain intent keeps existing friends, first-time seekers and roster questions separate', () => {
  for (const q of [
    'We need a designer',
    'Find members for my own team',
    'I have a team and I need an extra hand',
    'Our team needs one more member',
    'Who should I invite?',
    'I am looking for members',
    'Looking for team members',
    'Find team members',
    'Who could I invite?',
    'Which person should I invite to my group?',
    'Help me fill the last open spot on my team',
    'We have room for one more',
    'We need a replacement',
    'We are missing a backend dev',
    'I need someone who can pitch',
  ])
    assert.equal(teamReply(q, null, controls).recruit, true, q)
  for (const q of [
    'I want to join a public team as a member',
    'Do people need a designer? I want to join their team',
    'I need to find an open group on Hustly',
    'Do you know any teams still taking new people?',
    'Could I be matched with someone who likes strategy?',
    'Which teams are looking for designers?',
  ])
    assert.equal(teamIntent(q), 'find', q)
  for (const q of [
    'A teammate shared a code with me',
    'Can I sign up using my team’s code?',
    'A captain gave me their team code',
  ])
    assert.equal(teamIntent(q), 'code', q)
  assert.equal(teamIntent('No friends here, how can I join a team?'), 'find')
  assert.equal(teamIntent('Help me find new people to team up with'), 'find')
  for (const q of [
    'How many people can my team invite?',
    'What skills do I need?',
    'Show me my team members',
    'Do we need a developer to enter?',
    'How do I join?',
    'How do I enter without a team?',
    'No teammates, any events I can do myself?',
  ])
    assert.equal(teamIntent(q), undefined, q)
  for (const q of [
    'I want to invite my co-workers',
    'Where can I send our invite code to friends?',
    'Can I invite someone from outside the site?',
    'Invite someone I know offline',
    'I want to recruit my friends from outside of the platform',
  ])
    assert.equal(teamReply(q, null, controls).target, 'Copy', q)
})

test('The discover interview ends with a profile review, independent of joining a listed team', () => {
  const [event] = fixture().events
  let reply = startPairing(event, 'discover')
  for (const message of ['Figma', 'Saturday afternoons', 'Regular check-ins'])
    reply = advancePairing(reply.pairing, message, event, controls)
  assert.match(reply.answer, /review your profile/i)
  assert.equal(reply.pairing.mode, 'discover')
  assert.equal(reply.pairing.stage, 'ready')
  assert.equal(reply.pairing.role, 'Design')
  assert.equal(reply.pairing.time, 'Weekends')
  assert.equal(reply.pairing.want, 'Regular check-ins')
})

test('A listing supplies preferences, but the captain can override or reset them', () => {
  const data = fixture()
  data.teams[0].preferences = JSON.stringify({ role: 'Research', time: 'Daytime', want: 'Coding' })
  const start = recruitReply('I work in research. We need a designer for weekends.', data)
  assert.equal(start.pairing.stage, 'style')
  const { pairing } = advanceRecruit(start.pairing, 'competitive', data)
  assert.equal(pairing.stage, 'ready')
  const ranked = rankCandidates(pairing, data)
  assert.deepEqual(
    ranked.map((c) => c.id),
    ['d', 'c', 'b'],
  )
  assert.deepEqual(ranked[0].reasons, ['Design', 'Weekends', 'Competitive'])
  assert.deepEqual(ranked[2].reasons, ['Design'])
  const restart = recruitReply('', data, 'pulse', 8, controls, true)
  assert.equal(restart.pairing.stage, 'need')
  assert.equal(restart.pairing.time, undefined)
})

test('A competition title is not a skill, and a captain can switch to private invites mid-interview', () => {
  const data = fixture()
  const first = recruitReply('Find members for Code the City', data, 'pulse', 8)
  assert.equal(first.pairing.stage, 'need')
  const again = advanceRecruit(first.pairing, 'not a coder', data)
  assert.equal(again.pairing.stage, 'need')
  const answer = advanceRecruit(again.pairing, 'a developer for weeknights', data)
  assert.equal(answer.pairing.stage, 'style')
  const bypass = advanceRecruit(
    answer.pairing,
    'Actually I know my friends already',
    data,
    controls,
  )
  assert.equal(bypass.target, 'Copy')
  assert.equal(bypass.pairing, undefined)
  assert.equal(advanceRecruit(answer.pairing, 'cancel', data).pairing, undefined)
})

test('Stale conversations never show someone from another event or a locked roster', () => {
  const data = fixture()
  const { pairing } = recruitReply('We need a competitive designer for weekends', data)
  assert.equal(pairing.stage, 'ready')
  const bypass = advanceRecruit(pairing, 'I want to invite my friends', data, new Set(['My teams']))
  assert.equal(bypass.target, 'My teams')
  assert.match(bypass.answer, /privately/)
  assert.equal(bypass.pairing, undefined)
  data.teams[0].invites.push({ id: 'd' })
  data.candidates[0].eid = 'other'
  data.candidates.push({ ...data.candidates[2] })
  assert.deepEqual(
    rankCandidates(pairing, data).map((p) => p.id),
    ['c', 'b'],
  )
  data.teams[0].registered = Date.now()
  assert.deepEqual(rankCandidates(pairing, data), [])
  assert.equal(advanceRecruit(pairing, 'Daytime', data).pairing, undefined)
  data.teams[0].registered = null
  data.events[0].closes = Date.now() - 1
  assert.deepEqual(recruitable(data), [])
  assert.deepEqual(rankCandidates(pairing, data), [])
})
