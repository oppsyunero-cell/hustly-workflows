import test from 'node:test'
import assert from 'node:assert/strict'
import { guestScenarios } from '../scenarios/guests.js'
import { catalog } from '../events.js'

// Exercise the same chat route a visitor uses without contacting an AI provider.
process.env.AI_MODE = 'simulated'
for (const key of ['OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN'])
  delete process.env[key]
const { chat } = await import('../guide.js')

for (const { question, events, signedIn, body, expected, intent } of guestScenarios) {
  test('Guest / ' + intent + ' / ' + question, async () => {
    const result = await chat({ message: question, ...body }, events, signedIn)
    const { answer, target, search } = result
    const summary = JSON.stringify({ answer, target, picks: search?.picks })
    assert.ok(answer?.trim() && answer.length <= 1000, summary)
    assert.ok(!result.pairing && !result.recruit, summary)
    if (target) assert.ok(body.controls.includes(target), summary)
    if (expected.target) assert.equal(target, expected.target, summary)
    for (const term of expected.terms || []) {
      if (typeof term === 'string') assert.ok(answer.includes(term), summary)
      else assert.match(answer, term, summary)
    }
    if (expected.forbid) assert.doesNotMatch(answer, expected.forbid, summary)
    if (expected.picks) assert.deepEqual(search?.picks, expected.picks, summary)
    if (expected.count) assert.equal(search?.picks.length, expected.count, summary)
    if (search) {
      assert.ok(search.picks.length <= 3, summary)
      assert.equal(new Set(search.picks).size, search.picks.length, summary)
      for (const [index, id] of search.picks.entries()) {
        const chosen = events.find((e) => e.id === id)
        assert.ok(chosen?.closes > Date.now(), summary)
        if (intent === 'payout') {
          assert.ok(chosen.prize > 0, summary)
          const note = result.annotations[index]
          assert.ok(note.includes(chosen.prize.toLocaleString('en-US')), note)
          assert.ok(note.includes(chosen.currency || 'USD'), note)
          if (!chosen.org && !chosen.external) assert.match(note, /demo/i)
        }
        if (['skills', 'beginner'].includes(intent))
          assert.ok(result.annotations[index]?.length, summary)
        if (intent === 'no-code') assert.ok(chosen.noCode, summary)
        if (intent === 'solo' || expected.solo) assert.equal(chosen.min, 1, summary)
      }
    }
    if (['payout', 'prizes'].includes(intent))
      assert.doesNotMatch(
        answer,
        /guaranteed (?:win|cash|money|profit)|you(?:'ll| will) (?:earn|get paid)|easy (?:win|money)/i,
        summary,
      )
  })
}

// Unseen paraphrases are intentionally kept out of the intent index. Use a
// different eligibility requirement to catch memorization of training answers.
const examples = new Map(catalog(Date.now()).map((e) => [e.id, e]))
examples.set('L99', {
  ...examples.get('capital'),
  id: 'L99',
  org: true,
  title: 'Metro Finance Cup',
  details: { eligibility: ['Applicants must be at least 21 years old.'] },
})
const probes = [
  ['Is there a sign-up charge?', 'L99 shape', /fee|cost/i],
  ['Do I need to pay to participate?', 'L99 pulse', /fee|cost/i],
  ['I’m a student. Can I participate even if I’m 17?', 'L99 launch', /21/],
  ['Do I need ID to register?', 'L99 reef', /check|confirm|ask a question/i],
  [
    'Find the three quickest ways to win.',
    'green paper shape field',
    /no payout|no guarantee|not guaranteed|never guaranteed|odds/i,
    (e) => e.prize > 0,
  ],
  [
    'Any tips for first timers?',
    'shape market voices pulse',
    /start|beginner|first/i,
    (e) => e.noCode,
  ],
  ['Do I have to be a coder?', 'shape capital market green', /cod|program/i, (e) => e.noCode],
  [
    'Can I compete as a non-programmer?',
    'brand capital field neural',
    /cod|program/i,
    (e) => e.noCode,
  ],
  ['How do I enter without a team?', 'brand orbit paper neural', null, (e) => e.min === 1],
  [
    'No teammates, any events I can do myself?',
    'pulse field launch paper',
    null,
    (e) => e.min === 1,
  ],
]
for (const [message, deck, pattern, eligible] of probes) {
  test('Unseen guest phrase / ' + message, async () => {
    assert.ok(!guestScenarios.some((s) => s.question === message))
    const events = deck.split(' ').map((id) => examples.get(id))
    const view = eligible
      ? { controls: events.map((e) => 'event:' + e.id) }
      : { panel: 'details', eid: 'L99', controls: ['Ask a question', 'Create team'] }
    const result = await chat({ message, ...view }, events, false)
    const summary = JSON.stringify(result)
    assert.ok(!result.pairing && !result.recruit, summary)
    if (pattern) assert.match(result.answer, pattern, summary)
    if (!eligible) {
      assert.equal(result.target, 'Ask a question', summary)
      return
    }
    const selected = result.search?.picks
    assert.equal(new Set(selected).size, 3, summary)
    for (const id of selected) assert.ok(eligible(events.find((e) => e.id === id)), summary)
  })
}
