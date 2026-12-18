// node scripts/contest-report.js contest-review.html
import { readFileSync, writeFileSync } from 'node:fs'
import { contestScenarios } from '../scenarios/contests.js'
import { estimate } from '../contest-metrics.js'

process.env.AI_MODE = 'simulated'
const { chat } = await import('../guide.js')
const records = []
const catalog = {}
const now = Date.now()
for (const { seed, question, goal, context, body, events, expected } of contestScenarios(now)) {
  const { search, answer, annotations, evidence } = await chat(
    { message: question, ...body },
    events,
    false,
  )
  const picks = search?.picks || []
  const fields = events.map((event) => {
    const { id, title, type, location, noCode, min, max, prize, field, closes } = event
    catalog[id] = { title, type, location, noCode, min, max, closed: closes <= now }
    return [
      id,
      prize,
      field.people,
      field.entries,
      field.places,
      field.experienced,
      estimate(event).level,
    ]
  })
  const passed =
    JSON.stringify(expected) === JSON.stringify(picks) &&
    (!expected.length || search.ranking?.goal === goal)
  records.push({
    seed,
    question,
    goal,
    context,
    previous: body.search?.picks,
    answer,
    picks,
    expected,
    passed,
    annotations,
    evidence,
    fields,
  })
}
const template = readFileSync(new URL('./contest-report.html', import.meta.url), 'utf8')
const data = JSON.stringify({ catalog, records }).replaceAll('<', '\\u003c')
writeFileSync(
  process.argv[2] || 'contest-review.html',
  template.replace(/['"]__CONTEST_DATA__['"]/, () => data),
)
console.log(
  records.filter((r) => r.passed).length + ' of ' + records.length + ' ranking checks passed',
)
if (records.some((r) => !r.passed)) process.exitCode = 1
