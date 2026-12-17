import assert from 'node:assert/strict'
import test from 'node:test'
import { applyRuleValue, staleMentions } from '../src/stale.js'

const draft = {
  min: 2,
  max: 4,
  registration_deadline: '2026-11-30',
  summary: 'Đội 2–4 người, hạn đăng ký 30/11/2026.',
  eligibility: ['Sinh viên đại học, đội 2-4 người'],
  timeline: [
    { label: 'Registration closes', date: '2026-11-30', detail: '' },
    { label: 'Final', date: '2027-03-01', detail: '' },
  ],
  issues: [],
}

test('applying a rules deadline moves the matching timeline row only', () => {
  const next = applyRuleValue(draft, 'registration_deadline', '2027-10-01')
  assert.equal(next.registration_deadline, '2027-10-01')
  assert.deepEqual(next.timeline.map((r) => r.date), ['2027-10-01', '2027-03-01'])
  assert.equal(draft.timeline[0].date, '2026-11-30')
})

test('old deadline left in the summary becomes a warning', () => {
  const next = applyRuleValue(draft, 'registration_deadline', '2027-10-01')
  assert.deepEqual(next.issues.map((i) => i.field), ['summary'])
  assert.match(next.issues[0].message, /30\/11\/2026/)
})

test('old team range is flagged in summary and eligibility, once', () => {
  const a = applyRuleValue(draft, 'min', 1)
  assert.deepEqual(a.issues.map((i) => i.field), ['summary', 'eligibility'])
  const b = applyRuleValue(a, 'max', 3)
  assert.equal(b.issues.length, 2)
  assert.deepEqual([b.min, b.max], [1, 3])
})

test('no warning when the text already matches or numbers are only similar', () => {
  assert.deepEqual(staleMentions({ ...draft, summary: 'Đội 12–40 người', eligibility: [] }, 'min', 2), [])
  assert.deepEqual(staleMentions({ ...draft, summary: 'Hạn 130/11/20261', eligibility: [] }, 'registration_deadline', '2026-11-30'), [])
})
