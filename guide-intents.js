// Train once on the synthetic questions. Only term weights and labels inform
// routing. Event facts, names, private profiles and actions come from the app.
import { guestScenarios } from './scenarios/guests.js'
import { teamScenarios } from './scenarios/teams.js'

const filler = new Set(
  'a an are can could do does for how i is it me of on please should the this to what which would you am at by did here in us if that want there any from'.split(
    ' ',
  ),
)
// Consolidate common variations before fitting. Keep negation and pronouns
// like “we” and “my” that distinguish a captain from an individual seeker.
const synonyms = new Map(
  [
    'member candidate',
    'designer design figma illustrator',
    'developer coder engineer programmer',
    'friend classmate colleague coworker',
    'skill ability expertise prerequisite',
    'deadline close due cutoff',
    'solo alone myself individual',
    'payout payment paid money cash',
    'competition event contest',
    'recruit recruiting',
    'find match searching',
    'beginner newbie newcomer',
    'judge judging score scoring rubric',
    'invite invitation invited',
    'submit submission',
    'register registration apply',
  ].flatMap((group) => group.split(' ').map((w) => [w, group.split(' ')[0]])),
)
function features(message) {
  const tokens = (
    message
      .toLowerCase()
      .replaceAll('’', "'")
      .match(/[\p{L}\p{N}']+/gu) || []
  )
    .filter((w) => !filler.has(w))
    .map((w) => w.replace(/ies$/, 'y').replace(/([^s])s$/, '$1'))
    .map((w) => synonyms.get(w) || w)
  return new Set([...tokens, ...tokens.slice(1).map((word, i) => tokens[i] + ' ' + word)])
}

// Nearest-neighbour classifier with intent-specific term weights.
// Abstain on weak or conflicting evidence instead of forcing every message
// down a scripted path. A guess can never authorize an operation.
export function trainIntents(examples) {
  const frequency = new Map()
  const rows = examples.map(({ question, intent }) => {
    const terms = features(question)
    for (const key of terms) {
      const entry = frequency.get(key) || { count: 0, labels: new Set() }
      entry.count++
      entry.labels.add(intent)
      frequency.set(key, entry)
    }
    return { terms, intent }
  })
  // Reward terms that recur in one class and discount words like
  // “competition” and “team” that are shared across many intents.
  const weight = (term) => {
    const stats = frequency.get(term)
    if (!stats) return term.includes(' ') ? 0.06 : 0.3
    return ((term.includes(' ') ? 0.25 : 1) * Math.log(1 + stats.count)) / stats.labels.size ** 2
  }
  const total = (terms) => [...terms].reduce((sum, term) => sum + weight(term), 0)
  for (const row of rows) row.total = total(row.terms)
  return (message) => {
    const input = features(message)
    if (input.size < 2) return
    const size = total(input)
    const scores = new Map()
    for (const row of rows) {
      let shared = 0
      for (const term of row.terms) if (input.has(term)) shared += weight(term)
      if (!shared) continue
      const similarity = shared / Math.sqrt(row.total * size)
      scores.set(row.intent, Math.max(scores.get(row.intent) || 0, similarity))
    }
    const [first, other] = [...scores].sort((a, b) => b[1] - a[1])
    if (first && first[1] >= 0.67 && first[1] - (other?.[1] || 0) > 0.09) return first[0]
  }
}

export const inferIntent = trainIntents([...guestScenarios, ...teamScenarios])
