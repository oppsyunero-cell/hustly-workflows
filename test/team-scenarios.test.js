import assert from 'node:assert/strict'
import test from 'node:test'
import { teamScenarios } from '../scenarios/teams.js'
import { guestScenarios } from '../scenarios/guests.js'
import { advancePairing, profileOf, rankTeams, teamIntent } from '../teaming.js'
import { advanceRecruit, rankCandidates, recruitReply } from '../recruiting-guide.js'

process.env.AI_MODE = 'simulated'
const { chat } = await import('../guide.js')

test('The support corpus uses distinct questions and factual datasets across both audiences', () => {
  const questions = new Set()
  const catalogs = new Set()
  assert.ok(teamScenarios.length >= 80)
  assert.ok(guestScenarios.length >= 80)
  for (const { question, events } of [...teamScenarios, ...guestScenarios]) {
    const wording = question.toLowerCase().replace(/[^a-z0-9]/g, '')
    assert.ok(
      events.every(({ about, type }) => about && type),
      question,
    )
    const facts = events
      .map(({ about, type, location, min, max, prize, currency, details }) =>
        JSON.stringify([about, type, location, min, max, prize, currency, details]),
      )
      .sort()
      .join('\n')
    assert.ok(!questions.has(wording), question)
    assert.ok(!catalogs.has(facts), question)
    questions.add(wording)
    catalogs.add(facts)
  }
  assert.ok(catalogs.size >= 160)
  const candidates = teamScenarios.flatMap((s) => s.candidates ?? [])
  assert.equal(new Set(candidates.map((c) => c.role)).size, 5)
  assert.equal(new Set(candidates.map((c) => c.time)).size, 4)
  assert.equal(new Set(candidates.map((c) => c.style)).size, 3)
  const profiles = teamScenarios.filter((s) => s.preferences).map((s) => JSON.stringify(s.preferences))
  assert.equal(new Set(profiles).size, profiles.length)
  assert.ok(profiles.length >= 14)
})

const restricted = {
  guest: ['Sign in', /sign in/i],
  new: ['Create team', /create team/i],
  member: ['My teams', /captain/i],
  full: ['Register team', /full/i],
  locked: ['My teams', /locked/i],
  closed: ['Explore', /open/i],
  solo: ['Explore', /open/i],
}

function checkCaptain(s, start, controls) {
  const eid = s.events[0].id
  if (['closed', 'solo'].includes(s.condition)) {
    assert.ok(!start.recruit)
    assert.match(start.answer, /open/i)
  } else {
    assert.equal(start.recruit, true)
    assert.equal(start.eid, s.choose ? undefined : eid)
  }

  // This second gate must remain safe on its own for the direct Find members action.
  let turn = recruitReply(s.question, s, s.choose ? undefined : eid, undefined, controls)
  if (s.condition) {
    const [target, words] = restricted[s.condition]
    assert.equal(turn.target, target)
    assert.match(turn.answer, words)
    assert.ok(!turn.pairing)
    return
  }
  if (s.initial) assert.equal(turn.pairing.stage, s.initial)
  for (const message of s.answers) {
    assert.notEqual(turn.pairing.stage, 'ready')
    turn = advanceRecruit(turn.pairing, message, s, controls)
  }
  const state = turn.pairing
  assert.equal(state.stage, 'ready')
  assert.equal(state.mode, 'recruit')
  assert.equal(state.tid, s.tid)
  assert.equal(state.eid, eid)
  const matches = rankCandidates(state, s)
  const team = s.teams.find((t) => t.id === state.tid)
  const available = new Set(
    s.candidates
      .filter((c) => c.eid === eid && !team.invites.some((i) => i.id === c.id))
      .map((c) => c.id),
  )
  assert.equal(matches.length, Math.min(3, available.size))
  assert.equal(matches[0]?.name ?? null, s.first)
  if (s.first) {
    assert.ok(matches[0].reasons.length > 0)
    assert.match(turn.answer, /invite/i)
  } else assert.match(turn.answer, /no more|no .*available/i)
  for (const match of matches) {
    assert.ok(available.delete(match.id), 'Repeated or ineligible candidate')
    assert.equal(match.eid, eid)
    assert.ok(
      match.reasons.every((r) => [match.role, match.time, match.style, 'Flexible hours'].includes(r)),
    )
  }
}

function checkParticipant(s, start, controls) {
  assert.ok(!start.recruit)
  if (s.target) {
    assert.ok(!start.pairing)
    assert.equal(start.target, s.target)
    if (s.intent === 'code') assert.match(start.answer, /out of chat|never .*chat/i)
    else if (s.target === 'Public listing') {
      assert.match(start.answer, /turn off public listing/i)
      assert.match(start.answer, /(?:only|privately) with your friends/i)
    } else assert.match(start.answer, /privately/i)
    return
  }
  let turn = start
  assert.equal(turn.pairing.stage, s.intent === 'find' ? 'role' : 'intent')
  for (const answer of s.answers) turn = advancePairing(turn.pairing, answer, s.events[0], controls)
  if (s.intent === 'intent') {
    if (s.outcome === 'stop') {
      assert.ok(!turn.pairing)
      assert.match(turn.answer, /no request was sent/i)
    } else assert.equal(turn.pairing?.stage || turn.target, s.outcome)
    return
  }
  assert.equal(turn.pairing.stage, 'ready')
  assert.deepEqual(profileOf(turn.pairing), s.preferences)
  const matches = rankTeams(turn.pairing, s.pool, s.events, s.teams, s.pending)
  assert.equal(matches[0]?.name ?? null, s.first)
  assert.ok(matches.length <= 3)
  if (!s.first) assert.equal(matches.length, 0)
  for (const t of matches) {
    assert.equal(t.eid, s.events[0].id)
    assert.ok(t.size < s.events[0].max)
    assert.ok(!s.pending.some((p) => p.id === t.id))
  }
}

for (const s of teamScenarios) {
  test('Team / ' + s.intent + ' / ' + s.question, async () => {
    const { question, events, controls = [] } = s
    // Check routing without training fallback as well as the full guide entry point.
    assert.equal(teamIntent(question), s.intent)
    const start = await chat(
      { message: question, eid: s.choose ? undefined : events[0].id, controls },
      events,
      Boolean(s.user),
    )
    assert.equal(start.privateTurn, true)
    if (s.intent === 'recruit') checkCaptain(s, start, new Set(controls))
    else checkParticipant(s, start, new Set(controls))
  })
}

// Keep these questions out of the training inputs. They exercise new wording
// and overlapping controls from real participant and captain screens.
const invitationCases = [
  [
    'How do I stop receiving invites?',
    ['Stop invitations', 'My teams'],
    'Stop invitations',
    /stop invitations/i,
  ],
  [
    'I want to hide my profile from captains',
    ['My account', 'Stop invitations'],
    'Stop invitations',
    /profile|hide|hidden/i,
  ],
  [
    'Can I withdraw a pending invite?',
    ['Find members', 'Copy', 'Cancel invitation'],
    'Cancel invitation',
    /cancel invitation/i,
  ],
  ['Where can I see who I have invited?', ['My teams', 'My events'], 'My teams', /pending|sent/i],
  [
    'What happens if the person I invited says yes?',
    ['Find members', 'My teams'],
    null,
    /joins? (?:your |the )?(?:team|roster)|roster|member/i,
  ],
  [
    'Will they get an email when I invite them?',
    ['Find members', 'My teams', 'Copy'],
    null,
    /no[,. ]|doesn[’']t|don[’']t|won[’']t|no[t ]+.*email/i,
  ],
  [
    'How do I get invitations from captains?',
    ['Join a team', 'Get invitations', 'Invite code'],
    'Get invitations',
    /preferences|profile/i,
  ],
  [
    'Can I reject a captain’s invitation?',
    ['Accept invitation', 'Decline invitation', 'My teams'],
    'Decline invitation',
    /decline/i,
  ],
  [
    'How do I accept a team invitation?',
    ['Decline invitation', 'Accept invitation', 'My teams'],
    'Accept invitation',
    /join|roster/i,
  ],
  [
    'Can I invite my friend privately?',
    ['Copy', 'Cancel invitation', 'Find members'],
    'Copy',
    /private/i,
  ],
]
for (const [i, [message, controls, target, explanation]] of invitationCases.entries()) {
  test('Invitation follow-up / ' + message, async () => {
    const { events } = teamScenarios[i]
    assert.ok(![...guestScenarios, ...teamScenarios].some((s) => s.question === message))
    const reply = await chat({ message, controls, eid: events[0].id, panel: 'details' }, events, true)
    assert.ok(!reply.pairing && !reply.recruit, reply.answer)
    assert.doesNotMatch(reply.answer, /only help with Hustly/i)
    assert.match(reply.answer, explanation)
    if (/email/.test(message)) assert.match(reply.answer, /email/i)
    if (reply.target) assert.ok(controls.includes(reply.target), reply.answer)
    if (target) assert.equal(reply.target, target, reply.answer)
  })
}
