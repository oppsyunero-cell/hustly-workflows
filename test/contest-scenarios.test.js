import test from 'node:test'
import assert from 'node:assert/strict'
import { contestScenarios } from '../scenarios/contests.js'
import { guestScenarios } from '../scenarios/guests.js'
import { teamScenarios } from '../scenarios/teams.js'
import { estimate } from '../contest-metrics.js'
import { catalog } from '../events.js'

process.env.AI_MODE = 'simulated'
const { chat } = await import('../guide.js')
const events = catalog(Date.now()).filter((e) => !e.external)
const ask = (message, body = {}, list = events) => chat({ message, ...body }, list, false)
const picks = (result) => result.search?.picks ?? []
const normalize = (q) => q.toLowerCase().replace(/[^a-z0-9]/g, '')
const originals = [...guestScenarios, ...teamScenarios].map((row) => normalize(row.question))
const scenarios = [...contestScenarios()]

test('1,000 new questions have distinct simulated data, real constraints and closed decoys', () => {
  const seen = new Set(originals)
  const data = new Set()
  for (const { question, events, expected, context } of scenarios) {
    const key = normalize(question)
    assert(!seen.has(key), question)
    seen.add(key)
    if (!expected.length) assert.equal(context, 'Competitor cap', question)
    data.add(JSON.stringify(events.map(({ prize, field }) => [prize, field])))
    assert(!expected.includes('closed'))
    for (const e of events) {
      assert(!('difficulty' in e))
      const field = estimate(e)
      assert(
        field && field.people >= e.min * field.entries && field.people <= e.max * field.entries,
      )
    }
  }
  assert.equal(data.size, 1000)
  assert.equal(seen.size, originals.length + 1000)
})

for (const [goal, rows] of Object.entries(Object.groupBy(scenarios, (row) => row.goal))) {
  test('Rank 100 simulated ' + goal + ' requests across ten contexts', async () => {
    assert.equal(rows.length, 100)
    assert.equal(new Set(rows.map((r) => r.context)).size, 10)
    for (const { question, body, events, expected } of rows) {
      const reply = await ask(question, body, events)
      assert.deepEqual(picks(reply), expected, question)
      if (!expected.length) {
        assert.match(reply.answer, /No open contests/)
        assert(!reply.search)
        continue
      }
      assert.equal(reply.search.ranking.goal, goal, question)
      assert.match(reply.answer, /fictional.*No payout is guaranteed/i)
      assert.doesNotMatch(reply.answer, /will win|% (chance|odds)|you.ll earn/i)
      for (const [i, id] of expected.entries()) {
        const event = events.find((e) => e.id === id)
        assert(reply.annotations[i].includes(event.prize.toLocaleString('en-US') + ' USD'))
        assert(reply.evidence[i].includes(event.field.entries + ' entries'))
        assert(!reply.annotations[i].includes('undefined'))
      }
    }
  })
}

test('Changing only field data changes the shortlist even when the brief and prize remain identical', async () => {
  const first = { ...events[4], field: { people: 24, entries: 24, places: 4, experienced: 10 } }
  const second = {
    ...first,
    id: 'other',
    title: 'Other Display',
    field: { ...first.field, experienced: 20 },
  }
  const best = async () => picks(await ask('Any easy money?', {}, [first, second]))[0]
  assert.equal(await best(), first.id)
  first.field.experienced = 80
  assert.equal(await best(), second.id)
  first.field.places = 8
  assert.equal(await best(), first.id)
  first.field.entries = first.field.people = 120
  assert.equal(await best(), second.id)
  first.prize = 1_000_000
  assert.equal(await best(), second.id)
  assert.equal(picks(await ask('Largest payout?', {}, [first, second]))[0], first.id)
})

test('Guest sees a reason, can rerank previous options and inspect the evidence', async () => {
  const easy = await ask('Which one gives easy payout money?')
  assert.deepEqual(picks(easy), ['paper', 'voices', 'market'])
  assert.match(easy.answer, /Paper Trails.*6 entries per award.*8%/)
  const method = await ask('How did you estimate difficulty?', { search: easy.search })
  assert.match(method.answer, /8 × 1.15 = 9.2/)
  const rich = await ask('Which of these pays the most?', { search: easy.search })
  assert.deepEqual(picks(rich), ['market', 'paper', 'voices'])
  const why = await ask('Why the second one?', { search: rich.search })
  assert.match(why.answer, /Paper Trails.*24 people.*4 awards/)
  const compare = await ask('Which is harder, GreenTech Hackathon or Paper Trails?')
  assert.deepEqual(picks(compare), ['green', 'paper'])
  const smaller = await ask('What pays less than Street Eats Pitch?')
  assert.deepEqual(picks(smaller), ['shape', 'field', 'paper'])
  assert.match(
    (await ask('Does having more people always make a competition harder?')).answer,
    /20 per place/,
  )
})

test('Ranking respects the amount, people cap, location, prior pages, unknown fields and currency', async () => {
  const easy = await ask('Easy payout, at least $2k, online')
  const more = await ask('Show more', { search: easy.search })
  assert.equal(more.search.ranking.minPool, 2000)
  assert.equal(more.search.ranking.goal, 'easy')
  const all = [...picks(easy), ...picks(more)]
  assert.equal(new Set(all).size, 6)
  for (const id of all) {
    const e = events.find((e) => e.id === id)
    assert(e.prize >= 2000 && e.location === 'Online')
  }
  const list = [
    ...events,
    { ...events[0], id: 'L1', title: 'Local Cup', prize: 30000000, currency: 'VND', org: true },
  ]
  assert.deepEqual(picks(await ask('Highest VND prize?', {}, list)), ['L1'])
  assert.equal(picks(await ask('Biggest prize pool?', {}, list))[0], 'green')
  assert.equal(picks(await ask('Easiest VND contest?', {}, list)).length, 0)
  assert.match((await ask('How competitive is Local Cup?', {}, list)).answer, /can’t estimate/)
  assert.equal(estimate({ ...events[0], field: { ...events[0].field, places: 0 } }), undefined)
  assert.equal(estimate({ ...events[0], external: 'https://example.org' }), undefined)
  assert.equal(picks(await ask('Biggest payout under 100 competitors?'))[0], 'market')
  assert.equal(picks(await ask('Highest payout but fewest competitors?'))[0], 'forest')
  assert.equal(picks(await ask('How many people do I need on a team?')).length, 0)
  assert.equal(picks(await ask('Do I need to pay a fee to unlock my prize?')).length, 0)
})

test('Relative pool sizes use open listings in one currency and survive narrowing the results', async () => {
  const cheap = await ask('What pays the least?')
  assert.match(cheap.annotations[0], /1,800 USD .*Small pool/)
  const rich = await ask('Which is the biggest prize?')
  assert.match(rich.annotations[0], /25,000 USD .*Large pool/)
  const specific = await ask('Is the prize pool of Paper Trails large?')
  assert.match(specific.answer, /small pool among open USD contests/)
  const same = await ask('Which of these pays the most?', { search: cheap.search })
  assert.match(same.annotations[0], /Small pool/)
  const changed = events.map((e) => (e.id === 'paper' ? { ...e, prize: 50000 } : e))
  assert.match((await ask('Is the Paper Trails prize high?', {}, changed)).answer, /large pool/)
})
