import { z } from 'zod'
import { estimate, fieldSummary } from './contest-metrics.js'

const goals = {
  high: ['Largest prize pools first.', (e) => -e.prize],
  low: ['Smallest prize pools first.', (e) => e.prize],
  easy: ['Lighter competition first.', (_, f) => f.pressure],
  hard: ['Tougher competition first.', (_, f) => -f.pressure],
  few: ['Fewest competitors first.', (_, f) => f.people],
  many: ['Most competitors first.', (_, f) => -f.people],
  entries: ['Fewest competing entries first.', (_, f) => f.entries],
  packed: ['Most competing entries first.', (_, f) => -f.entries],
  novice: ['Fewest prior finalists by share.', (_, f) => f.experienced],
  expert: ['Highest share of prior finalists.', (_, f) => -f.experienced],
  awards: ['Most paid places first.', (_, f) => -f.places],
  density: ['Fewest people per award first.', (_, f) => f.people / f.places],
  ratio: ['Fewest entries per award first.', (_, f) => f.perPlace],
  value: ['I ranked pool size against estimated difficulty.', (e, f) => -e.prize / f.pressure],
}

export const rankingContext = z.object({
  goal: z.enum(Object.keys(goals)),
  currency: z.enum(['USD', 'VND']).optional(),
  minPool: z.number().min(0).finite().optional(),
  maxPool: z.number().min(0).finite().optional(),
  maxPeople: z.number().int().positive().optional(),
})

export const isDemo = (e) => (!e.org && !e.external) || /fictional demo/i.test(e.about)
export const amount = (e) => e.prize.toLocaleString('en-US') + ' ' + (e.currency || 'USD')
const fmt = (n) => n.toLocaleString('en-US', { maximumFractionDigits: 1 })

// Use midranks to keep tied prizes together. A narrow search or a follow-up
// should not turn the smallest pool in the catalog into a "large" prize.
export function poolBand(item, events, now) {
  if (!(item.prize > 0 && item.closes > now)) return
  const same = events.filter(
    (e) => e.closes > now && e.prize > 0 && (e.currency || 'USD') === (item.currency || 'USD'),
  )
  const prices = same.map((e) => e.prize)
  if (new Set(prices).size < 3) return
  const below = prices.filter((n) => n < item.prize).length
  const tied = prices.filter((n) => n === item.prize).length
  const position = (below + tied / 2) / prices.length
  return position < 1 / 3 ? 'Small' : position > 2 / 3 ? 'Large' : 'Midrange'
}

// Prefer what the visitor explicitly wants to optimize over the word "prize".
function goalFor(q, money) {
  // "An event about making life easier" is a search topic, not a request
  // to rank the competition itself.
  if (
    /\b(?:events?|competitions?|contests?|hackathons?) (?:is |are )?(?:about|on the topic of|to help)\b/.test(
      q,
    )
  )
    return
  if (
    /\b(team size|team members|on (?:my|a|our|the) team|per team|how many people (?:do|can|should|must)|(?:hard|difficult|easy) to (?:register|join|sign up|submit))\b/.test(
      q,
    )
  )
    return
  if (money && /\b(high to low|largest to smallest|descending|highest to lowest)\b/.test(q))
    return 'high'
  q = q.replace(/\bwithout (?:any )?(?:a team|teammates?|cod(?:e|ing)|programming)\b/g, '')
  const fewer =
    /\b(few(?:er|est)?|small(?:er|est)?|less|least|low(?:er|est)?|light(?:er|est)?|thin(?:ner|nest)?|sparse|weak(?:er|est)?|avoid|without|not many|little|modest|cheap|tiny|quiet(?:er|est)?)\b/.test(
      q,
    )
  const easy =
    /\b(eas(?:y|ier|iest|ily)|quick(?:er|est)?|achievable|winnable|realistic|attainable|manageable|odds|chances?|shot|approachable|accessible|beginner.friendly|win something)\b/.test(
      q,
    )
  const bigPrize =
    /\b(big(?:ger|gest)?|decent|high(?:er|est)?|good|large(?:r|st)?|solid|better|best|more|most)\b.{0,15}\b(prizes?|payouts?|money|rewards?|pay|cash)\b/.test(
      q,
    )
  const smallField =
    /\b(?:less|low(?:er|est)?|little|without much|not (?:too )?many|not a lot of|few(?:er|est)?|small(?:er|est)?) (?:competition|pressure|difficulty|competitors|entrants|crowd|contest|field)\b|\b(?:least|less) competitive\b/.test(
      q,
    )
  if (
    /\b(?:best|good|most|better) value\b|\b(value for|bang for|worth (?:it|the|my)|balance|trade.off|reward (?:vs|for|per)|money per entry|risk (?:vs\.?|versus|and) reward|risk.reward)\b/.test(
      q,
    ) ||
    (bigPrize && (easy || smallField))
  )
    return 'value'
  if (/\b(people|competitors|participants|entrants) per (?:award|place|prize)\b/.test(q))
    return 'density'
  if (
    /\b(entries|teams|submissions) (competing |vying )?(per|for each) (paid |prize.winning )?(award|place|prize|spot)\b/.test(
      q,
    )
  )
    return 'ratio'
  if (/\b(number of awards|paid places|prize slots)\b.{0,50}\b(most|highest|largest)\b/.test(q))
    return 'awards'
  if (
    /\b(most|more|many|largest|highest|greatest|maximum|widest|lots of)\b.{0,32}\b(awards|places|paid spots|prize slots|winners|winning spots|prize positions|prizes)\b|\b(pays|pay|reward|rewards) (?:the )?most (?:teams|entries|people)\b/.test(
      q,
    )
  )
    return 'awards'
  if (
    /\b(finalists?|veterans?|experienced|experience level|seasoned|pros|experts?|competency|rookies?|newcomers?)\b/.test(
      q,
    ) &&
    !/\b(what|need|require)\b.{0,16}\bexperience\b/.test(q)
  ) {
    const novices = /\b(rookies|newcomers|inexperienced)\b/.test(q)
    return fewer !== novices ? 'novice' : 'expert'
  }
  if (/\b(most pressure|competition (?:is )?(?:fiercest|toughest|stiffest|strongest))\b/.test(q))
    return 'hard'
  if (
    /\b(competitors?|opponents?|people|participants?|entrants?|crowds?|crowded|uncrowded|popular|busy|quietest|turnout|headcount|participation|signups?)\b/.test(
      q,
    ) &&
    !money
  )
    return fewer || /\b(uncrowded|quietest)\b/.test(q) ? 'few' : 'many'
  if (
    /\b(entries|submissions|teams competing|competing teams)\b/.test(q) &&
    /\b(fewest|fewer|more|many|most|largest|smallest|least|highest|lowest)\b/.test(q)
  )
    return fewer ? 'entries' : 'packed'
  if (
    /\b(hard(?:er|est)?|tough(?:er|est)?|most difficult|most challenging|strongest competition|(?:high(?:er|est)?|intense|stiff|fierce|stiffest|fiercest) (?:pressure|competition|difficulty)|(?:more|most) competitive)\b/.test(
      q,
    )
  )
    return 'hard'
  if (
    /\b(where can i win|best bet|best shot|best chance|most winnable|easy wins?|easiest|tough to beat|low hanging fruit)\b/.test(
      q,
    )
  )
    return 'easy'
  if (
    /\b(difficulty|difficult|competitive|pressure|challenging|winnable|odds|chances?|easier|easiest to win|likely to win|least contested)\b/.test(
      q,
    ) ||
    /\b(low(?:er|est)?|less|least|little|weak|light|soft|without much) competition\b/.test(q) ||
    (easy &&
      (money ||
        /\b(win|winning|place|prizes?|rank|award|cash|contests?|events?|competitions?|take home|shortlisted)\b/.test(
          q,
        )))
  )
    return 'easy'
  if (money && bigPrize) return 'high'
  if (money)
    return fewer || /\b(pays? (?:the )?least|bottom|low[ -]paying|ascending|cheapest)\b/.test(q)
      ? 'low'
      : 'high'
}

// Keep constraints on "show more" and follow-ups. Parse monetary bounds only
// when the number is a currency amount or explicitly describes a prize pool.
function filters(q, previous) {
  const currency = /\bvnd\b|₫|vietnamese dong/.test(q)
    ? 'VND'
    : /\busd\b|\$|\bdollars?\b/.test(q)
      ? 'USD'
      : previous?.currency
  const values = { ...previous, currency }
  if (currency !== previous?.currency) {
    delete values.minPool
    delete values.maxPool
  }
  const people = q.match(
    /\b(under|fewer than|less than|at most|no more than)\s+([\d,]+)\s+(?:people|competitors|participants|entrants)\b/,
  )
  if (people) {
    const limit = +people[2].replaceAll(',', '') - Number(!/at most|no more/.test(people[1]))
    if (Number.isSafeInteger(limit)) values.maxPeople = limit
  }
  const pattern =
    /\b(at least|over|above|more than|under|below|less than|at most|up to)\s*(\$?)\s*(\d[\d,]*(?:\.\d+)?)([km]?)\b(?:\s*(usd|vnd|dollars?|in prizes|prize|pool))?/g
  for (const [, op, dollar, n, suffix, unit] of q.matchAll(pattern)) {
    if (!dollar && !unit) continue
    const v = Number(n.replaceAll(',', '')) * (suffix === 'k' ? 1000 : suffix === 'm' ? 1000000 : 1)
    if (!Number.isFinite(v)) continue
    if (/least|over|above|more/.test(op)) values.minPool = v + Number(op !== 'at least')
    else values.maxPool = v - Number(!/at most|up to/.test(op))
  }
  return values
}

export function explainField(event) {
  const f = estimate(event)
  if (!f)
    return 'I can’t estimate difficulty without entry counts, paid places and prior experience.'
  return (
    f.level +
    ' estimated difficulty. ' +
    fmt(f.people) +
    ' people in ' +
    fmt(f.entries) +
    ' entries compete for ' +
    f.places +
    (f.places === 1 ? ' award' : ' awards') +
    ' (' +
    fmt(f.perPlace) +
    ' entries per award). ' +
    f.experienced +
    '% of entries include a prior finalist. More entries per award and more prior finalists raise the estimate.'
  )
}

export function contestAdvice({
  q,
  prizeQuestion,
  previous,
  refine,
  current,
  matches,
  events,
  now,
  respond,
  check,
}) {
  if (
    /\b(what if|does|would|do|why|if there|how (?:do|does)|is it true)\b/.test(q) &&
    /\b(people|entries|competitors|entrants|awards|finalists)\b/.test(q) &&
    /\b(harder|easier|affect|lots|increase|double|instead|always|more people|bigger field)\b/.test(
      q,
    ) &&
    !current &&
    !/\b(which|show|rank|find|suggest|recommend)\b/.test(q)
  ) {
    return respond(
      'With the same number of awards and similar experience, more entries make winning harder. For example, 100 entries for 5 awards means 20 per place. With 10 awards that falls to 10. Teammates count as one entry. More past finalists also raise my difficulty estimate.',
    )
  }
  if (
    !current &&
    (/\b(?:how (?:is|do|did|are)|explain|what determines|what affects)\b.{0,48}\b(?:difficulty|competitive|pressure)\b/.test(
      q,
    ) ||
      (previous &&
        /\b(?:why these|why those|how did you (?:rank|choose|pick)|why this order|why\?$)/.test(q)))
  ) {
    const method =
      'I divide entries by paid places and increase that figure by the percentage of entries with a prior finalist. For example, 40 entries for 5 places with 15% prior finalists gives 8 × 1.15 = 9.2. Up to 10 is low difficulty, up to 25 is moderate, and above that is high. These are demo estimates.'
    if (previous?.goal === 'value')
      return respond('I rank the prize pool divided by the difficulty score. ' + method)
    if (
      previous &&
      !/difficulty|pressure|competitive/.test(q) &&
      !['easy', 'hard'].includes(previous.goal)
    )
      return respond(
        goals[previous.goal][0] +
          ' I use open contests that match your filters. Each entry counts once, even for teams. Pool totals are compared within the same currency.',
      )
    return respond(method)
  }
  const continuing = previous && refine
  const criteria = filters(q, continuing ? previous : null)
  // Numeric conditions restrict the pool of options. Words like "least"
  // in "at least $5k" must not reverse the chosen sort.
  const request = q
    .replace(
      /\b(?:at least|at most|under|below|less than|over|above|up to|(?:no )?more than|fewer than)\s*\$?\s*[\d,.]+[km]?\s*(?:people|entrants|competitors|participants|usd|vnd|dollars?)?/g,
      ' ',
    )
    .replace(/\b(?:only consider )?pools? of\s*(?=\.|$)/g, '')
  const relative =
    previous &&
    /^(?:(?:what|how) about |(?:show|give) me )?(?:even )?(?:lower|higher|less|smaller|bigger|larger|lowest|highest)(?: ones?)?\??$/.test(
      request,
    )
  const money =
    prizeQuestion ||
    (relative && ['high', 'low'].includes(previous.goal)) ||
    /\b(paying|pays?|rewards?|earnings|payday|jackpot|pools?|usd|vnd|dollars?)\b|\$/.test(request)
  const why = previous && /\b(why|explain|how did you|how are you)\b/.test(q)
  let goal =
    goalFor(request, money) ||
    (continuing && previous.goal) ||
    (criteria.maxPeople ? 'few' : criteria.minPool || criteria.maxPool ? 'high' : undefined)
  if (
    current &&
    current.prize > 0 &&
    money &&
    /\b(less|more|smaller|bigger|higher|larger|lower|greater)\b.{0,20}\bthan\b/.test(q)
  ) {
    const below = /\b(less|smaller|lower)\b/.test(q)
    criteria.currency = current.currency || 'USD'
    if (below) criteria.maxPool = current.prize - 1
    else criteria.minPool = current.prize + 1
    goal = below ? 'high' : 'low'
    current = null
  }
  const byPool = goal === 'high' || goal === 'low'
  if (current) {
    if (
      (!goal || byPool) &&
      !why &&
      !/\b(how many (?:prizes|awards|teams|entries|signups)|paid places)\b/.test(q)
    )
      return
    const total =
      current.prize > 0
        ? current.title + ' has a ' + amount(current) + ' pool. '
        : current.title + '. '
    const suffix = isDemo(current) ? ' Demo only. No payout is guaranteed.' : ' ' + check
    return respond(total + explainField(current) + suffix)
  }
  if (!goal) return

  const ranking = { ...criteria, goal }
  const { currency, minPool, maxPool, maxPeople } = ranking
  const funded = matches.filter(
    (e) =>
      e.prize > 0 &&
      Number.isFinite(e.prize) &&
      (!currency || (e.currency || 'USD') === currency) &&
      (minPool == null || e.prize >= minPool) &&
      (maxPool == null || e.prize <= maxPool),
  )
  const [intro, score] = goals[goal]
  const eligible = funded.filter((e) => {
    const field = estimate(e)
    return (byPool || field) && (maxPeople == null || field?.people <= maxPeople)
  })
  if (!eligible.length) {
    if (funded.length && !byPool && !funded.some(estimate))
      return respond(
        'I can’t estimate competition here. These listings lack entry counts, paid places or finalist history. Try comparing prize pools instead.',
      )
    return respond(
      'No open contests with a listed prize pool match those limits. Try a different category or amount. No payout is guaranteed.',
    )
  }

  // Never order a numeric VND prize against a USD amount. Keep currency
  // groups separate for comparisons of money. Pressure needs no conversion.
  const groups = Object.values(
    Object.groupBy(eligible, (e) => (byPool || goal === 'value' ? e.currency || 'USD' : 'all')),
  )
  groups.sort((a, b) => b.length - a.length)
  for (const group of groups)
    group.sort((a, b) => score(a, estimate(a)) - score(b, estimate(b)) || a.id.localeCompare(b.id))
  const picks = groups.flat().slice(0, 3)
  const top = picks[0]
  const f = estimate(top)
  const mixed = groups.length > 1
  const notes = goal === 'easy' ? [] : [intro]
  if (mixed) notes.push('I ranked each currency separately.')
  if (minPool != null || maxPool != null) {
    const limits = [
      minPool != null && 'at least ' + fmt(minPool),
      maxPool != null && 'at most ' + fmt(maxPool),
    ].filter(Boolean)
    notes.push('Pools of ' + limits.join(' and ') + (currency ? ' ' + currency : '') + '.')
  }
  if (['easy', 'hard', 'value'].includes(goal)) {
    const leader =
      goal === 'easy' && picks.some((e) => estimate(e).pressure > f.pressure)
        ? ' looks easier with '
        : ' has '
    notes.push(
      top.title +
        leader +
        fmt(f.perPlace) +
        ' entries per award and ' +
        f.experienced +
        '% prior finalists.',
    )
    if (goal === 'easy') {
      const richer = eligible
        .filter((e) => (e.currency || 'USD') === (top.currency || 'USD') && e.prize > top.prize)
        .sort((a, b) => b.prize - a.prize)[0]
      if (richer && estimate(richer).perPlace > f.perPlace)
        notes.push(
          richer.title +
            ' has a bigger pool but ' +
            fmt(estimate(richer).perPlace) +
            ' entries per award.',
        )
    }
  }
  if (eligible.length < funded.length && eligible.length < 3 && !maxPeople)
    notes.push('I skipped listings without field data.')
  if (picks.some(isDemo)) notes.push('Demo figures are fictional.')
  notes.push('No payout is guaranteed.')
  const annotations = picks.map((item) => {
    const band = poolBand(item, events, now)
    return amount(item) + (band ? ' · ' + band : '') + ' pool' + (isDemo(item) ? ' · Demo' : '')
  })
  const result = respond(notes.join(' '), picks, annotations)
  return {
    ...result,
    ranking,
    evidence: picks.map((item) => {
      const field = estimate(item)
      if (!field) return 'Entry statistics unavailable'
      if (goal === 'few' || goal === 'many')
        return fmt(field.people) + ' competitors · ' + field.entries + ' entries'
      if (goal === 'density')
        return (
          fmt(field.people / field.places) + ' people per award · ' + fmt(field.people) + ' people'
        )
      if (goal === 'ratio')
        return fmt(field.perPlace) + ' entries per award · ' + field.entries + ' entries'
      return fieldSummary(field)
    }),
    hasMore: eligible.length > picks.length,
  }
}
