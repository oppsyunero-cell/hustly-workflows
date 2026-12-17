import test from 'node:test'
import assert from 'node:assert/strict'
import { inferIntent, trainIntents } from '../guide-intents.js'
import { teamScenarios } from '../scenarios/teams.js'
import { guestScenarios } from '../scenarios/guests.js'
import { catalog } from '../events.js'

process.env.AI_MODE = 'simulated'
const { chat } = await import('../guide.js')
const events = catalog(Date.now())
const corpus = [...guestScenarios, ...teamScenarios]

test('Training uses the labels and abstains on unknown and conflicting questions', () => {
  const same = [{ question: 'Find helpful collaborators', intent: 'recruit' }]
  assert.equal(trainIntents(same)('Find helpful collaborators'), 'recruit')
  assert.equal(
    trainIntents([...same, { ...same[0], intent: 'find' }])('Find helpful collaborators'),
    undefined,
  )
  assert.equal(inferIntent('Where should I book my flights?'), undefined)
  assert.equal(inferIntent('What is for dinner?'), undefined)
  for (const { question, intent } of corpus) assert.equal(inferIntent(question), intent, question)
})

test('Unseen paraphrases resolve against a changed catalog without memorizing the answers', async () => {
  const event = {
    ...events.find((e) => e.id === 'green'),
    about: 'Create a poster for the town fair.',
    noCode: true,
  }
  const question = 'What abilities do I need?'
  assert.ok(corpus.every((s) => s.question !== question))
  assert.equal(inferIntent(question), 'skills')
  const reply = await chat({ message: question, eid: event.id }, [event], false)
  assert.match(reply.answer, /visual design/)
  assert.match(reply.answer, /No coding is required/)
  const deadline = 'When is the cutoff for GreenTech Hackathon?'
  assert.equal(inferIntent(deadline), 'deadline')
  assert.match((await chat({ message: deadline }, [event], false)).answer, /closes.*ICT/)
})

test('Unseen requests distinguish existing teammates from public matches and coding event searches', async () => {
  const ask = (message) => chat({ message, controls: ['Copy', 'Create team'] }, events, true)
  for (const message of [
    'Can I invite someone who is not on Hustly?',
    'How do I add a person I already know?',
    'I know my teammates, I want to invite them.',
  ]) {
    const answer = await ask(message)
    assert.equal(answer.target, 'Copy')
    assert.ok(!answer.pairing && !answer.recruit)
  }
  assert.ok((await ask('Looking for teammates for my existing team')).recruit)
  assert.equal((await ask('I want to create a team')).target, 'Create team')
  const results = await ask('Which events need coding skills?')
  assert.ok(results.search.picks.length)
  for (const id of results.search.picks)
    assert.match(events.find((e) => e.id === id).about, /source code/i)
})

// Remove the example under test from the classifier, keeping platform rules
// and live catalog grounding intact. Check the same actionable outcomes.
test('All 160 routes and shortlists survive withholding their own training question', async () => {
  const outcome = ({ search, recruit, pairing, target }) => ({
    events: search?.picks,
    recruit,
    stage: pairing?.stage,
    target,
  })
  for (const row of corpus) {
    const { question, events, body, controls, choose, user, signedIn } = row
    const classify = trainIntents(corpus.filter((sample) => sample.question !== question))
    const request = {
      message: question,
      ...(body || { controls, eid: choose ? undefined : events[0].id }),
    }
    const args = [request, events, signedIn ?? Boolean(user)]
    const full = await chat(...args)
    const withheld = await chat(...args, undefined, undefined, classify)
    assert.deepEqual(outcome(withheld), outcome(full), question)
  }
})

test('Polite requests for three options still return three actionable results', async () => {
  for (const message of [
    'Please recommend three competitions.',
    'Can you show me three events?',
    'Could you suggest 3 events?',
    'Can you recommend some events for me?',
    'Which are the best competitions to start with?',
  ]) {
    assert.ok(corpus.every((row) => row.question !== message))
    const result = await chat({ message }, events, false)
    assert.equal(new Set(result.search?.picks).size, 3, message)
  }
})
