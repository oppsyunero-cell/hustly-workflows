import { amount, contestAdvice, poolBand, isDemo as demo } from './contest-coach.js'

// Shared with provider-backed answers. The local paths below use only published event data.
export const guestGuidance = `Suggest practical skills from the task, without inventing prerequisites or judging rules. For beginners, explain what they could make first. A prize pool is a total, never a guaranteed payment or a measure of winning odds. Demo prizes are fictional. Keep currencies separate. For demo fields, estimate relative difficulty from entries per paid place and the percentage with prior finalists. Always label simulated figures. Never invent missing counts or personal odds. Refer fees, award splits and payment terms to the official organizer. Warn against paying to claim a prize.`

// These are practice suggestions, never requirements. Match the actual brief before its category.
const practice = [
  [/observations|fieldwork/i, 'observation and report writing'],
  [/poster|illustrat|icons|zine/i, 'visual design and layout'],
  [/user journey|usability/i, 'user research and prototype testing'],
  [/campaign|channel plan/i, 'audience research and campaign planning'],
  [/financial model|budget|costs/i, 'spreadsheet analysis and presenting a recommendation'],
  [/audio story/i, 'interviewing and audio editing'],
  [/dataset|data analysis|visualization/i, 'data analysis and visualization'],
  [/source code/i, 'programming and testing a working app'],
]
const byCategory = {
  Design: 'visual design and explaining your choices',
  Hackathon: 'prototyping, testing and demonstrating a solution',
  Research: 'research, analysis and clear writing',
  'Case competition': 'business analysis and presenting a recommendation',
  'Pitch / Startup': 'pitching, customer research and budgeting',
}
function skills(e) {
  return (
    practice.find(([pattern]) => pattern.test(e.about))?.[1] ||
    byCategory[e.type] ||
    'planning the project and explaining the result'
  )
}

function starterPicks(events) {
  const ranked = events
    .filter((e) => !e.external)
    .sort(
      (a, b) =>
        Number(!!b.noCode) - Number(!!a.noCode) ||
        Number(b.min === 1) - Number(a.min === 1) ||
        a.closes - b.closes,
    )
  const first = Object.values(Object.groupBy(ranked, (e) => e.type)).map((group) => group[0])
  return [...new Set([...first, ...ranked])].slice(0, 3)
}

// Explicit requests take priority over a match from the training examples.
const topics = [
  ['fraud', /\b(scam|fraud|suspicious|pay.{0,28}(?:claim|release|unlock)|processing fee|deposit|upfront)\b/],
  ['fees', /\b(fees?|(?:entry|sign[ -]?up|registration) charges?|(?:entry|registration) cost|(?:does it|how much to) cost)\b/],
  ['fees', /\b((?:is|are) (?:it|this|they|these) free|free to (?:join|enter|register|participate)|(?:registration|entry|register|enter|apply) (?:for )?free)\b/],
  ['fees', /\b(pay (?:to|for) (?:enter|entry|register|registration|join)|without paying|do for free|need to pay|have to pay)\b/],
  ['prizes', /\b(prizes?|pay ?outs?|money|cash|winnings?|paid|pays? (?:me|(?:the )?(?:most|best|highest))|odds)\b/],
  ['prizes', /\b(win (?:quickly|easily)|(?:easiest|quickest|fastest) ways? to win|(?:easy|easiest|guaranteed|chances? of) (?:to )?win(?:ning)?)\b/],
  ['judging', /\b(judg(?:es|ed|ing|e)|rubric|scor(?:es?|ed|ing)|evaluation criteria|winners? (?:chosen|selected))\b/],
  ['eligibility', /\b(eligib\w*|qualify|age limit|minimum age|(?:under|i'm|i am|aged?) \d{1,2}(?!\d| (?:competitors|participants|people|entrants))|high school|non[ -]student|students? only|international students?)\b/],
  ['eligibility', /\b(?:need|require|submit|upload) (?:an? )?(?:student )?id\b/],
  ['beginner', /\b(beginners?|newbie|first (?:time|competition|event|contest)|(?:events?|competitions?) to start with|first[ -](?:timers?|try|attempt)|no experience|inexperienced|easy to start|easiest (?:event|competition|contest)|new to (?:this|competitions|hackathons))\b/],
  ['skills', /\b(skills?|prerequisites?|background|experience (?:do|is|required)|what should i (?:know|learn))\b/],
]
const otherTask = /\b(team ?mates?|recruit|team up|team code|find members|join a team|invite|log in|sign in|verification|publish|draft|screen submissions|organize|my listing|as an organizer|override|my competition|host a)\b/
const paymentTerms = /\b(when|split|divide|tax(?:es)?|transfer|collect|claim|per (?:head|person|member|teammate)|paid (?:by|out)|get paid|participat\w*|just for|everyone|guaranteed)\b/

// Keep organizer notes in the listing when quoting them could give unsafe
// instructions or truncate conditions that affect who can enter.
function canQuote(values) {
  const unsafe = /https?:|www\.|[<>@]|\b(?:pay|wire|transfer|deposit|bank account|credit card|ignore|disregard|override)\b/i
  const full = values.join(' ')
  return full.length > 0 && full.length <= 640 && !unsafe.test(full)
}

export function coach({
  message,
  events,
  current,
  available,
  signedIn,
  intent,
  previousPicks = [],
  now = Date.now(),
  candidates = events,
  previousRank,
  refine,
  comparison = [],
}) {
  const e = current || (!comparison.length && !/worth it/i.test(message) && /\b(it|this one|that one)\b/i.test(message) ? previousPicks[0] : null)
  // Words in a title (for example Orbit Research Prize) aren't necessarily the question.
  let q = message
    .toLowerCase()
    .replaceAll('’', "'")
    .replace(e?.title.toLowerCase() || '', '')
    .trim()
  for (const item of comparison) q = q.replace(item.title.toLowerCase(), '')
  if (!q || otherTask.test(q)) return
  if (!/\b(?:no|without)[ -]code\b/.test(q) && /\b(?:write|give|show|generate|debug)\b.{0,25}\bcode\b/.test(q) && !/\b(?:have to|need to|must i) write\b/.test(q)) return

  const subject = topics.find(([, pattern]) => pattern.test(q))?.[0] || intent
  if (subject === 'eligibility' && !e) return
  const respond = (answer, picks, annotations) => {
    if (picks?.length) return { answer, picks: picks.map((item) => item.id), annotations }
    const keys = [e?.external && 'Visit organizer', e?.org && 'Ask a question', e && 'event:' + e.id]
    return { answer, target: keys.find((key) => available.has(key)) }
  }
  const check = e?.external
    ? 'Use Visit organizer to confirm the official rules.'
    : e?.org
      ? (signedIn ? 'Use' : 'Sign in and use') + ' Ask a question to confirm with the organizer.'
      : 'Check the official rules with the organizer.'
  // Only rank for discovery questions, using the same filters as the event search.
  const matches = () => {
    const subset = !comparison.length && previousPicks.length && /\b(these|those|them|which one|of the three)\b/.test(q)
    return candidates.filter((item) =>
      item.closes > now && (!subset || previousPicks.some((pick) => pick?.id === item.id)))
  }

  if (!e && /\b(?:events?|competitions?|contests?|hackathons?) (?:that )?(?:need|require) (?:coding|coders?|programming|programmers?)\b/.test(q)) {
    const picks = matches().filter(item => !item.noCode && /\b(?:source code|code a tool|write code)\b/i.test(item.about)).slice(0,3)
    return picks.length
      ? respond('These briefs explicitly ask for code. Open one to review the deliverables.', picks)
      : respond('I couldn’t verify a coding requirement for the current matches. Check the organizer’s rules.')
  }

  if (subject === 'fraud')
    return respond(
      'Don’t pay to claim a prize or share banking details in chat. Verify the request through the organizer’s official contact before taking any action.',
    )
  if (subject === 'fees') return respond('I can’t confirm the entry fee here. ' + check)

  const prizeQuestion = subject === 'prizes' || subject === 'payout'
  if (!['eligibility', 'judging', 'skills'].includes(subject) && !(prizeQuestion && paymentTerms.test(q))) {
    const advice = contestAdvice({
      q, prizeQuestion, previous: previousRank, refine, current: e,
      matches: matches(), events, now, respond, check,
    })
    if (advice) return { ...advice, contest: true }
  }

  if (prizeQuestion) {
    const warning = 'No payout is guaranteed. '
    const terms = paymentTerms.test(q)
    if (e) {
      const band = poolBand(e, events, now)
      const total =
        e.prize > 0
          ? e.title + ' lists a prize pool of ' + amount(e) + '.' +
            (band ? ' That’s a ' + band.toLowerCase() + ' pool among open ' + (e.currency || 'USD') + ' contests.' : '')
          : 'No prize pool is confirmed for ' + e.title + '.'
      if (demo(e)) return respond(total + ' This is a demo with no real payout.')
      return respond(
        total + ' ' + warning + (terms ? 'Check who qualifies, the split and payment dates. ' : '') + check,
      )
    }
    if (terms)
      return respond(
        warning +
          'Ask the organizer who qualifies, how the prize pool is split and when winners are paid. Demo awards are fictional.',
      )
    return respond(warning + check)
  }

  if (subject === 'judging') {
    const criteria = e?.details?.judging || []
    if (canQuote(criteria.map((c) => c.criterion))) {
      const weights = criteria.map((c) => c.criterion + ' (' + c.weight + '%)').join(', ')
      return respond(`Published judging criteria for ${e.title} — ${weights}. Address each criterion in your submission.`)
    }
    return respond(
      'Look for Judging criteria in the competition details. The organizer makes the final decision. ' + check,
    )
  }
  if (subject === 'eligibility') {
    const rules = e?.details?.eligibility || []
    if (!canQuote(rules)) return respond('I can’t verify your eligibility here. ' + check)
    return respond('Published eligibility for ' + e.title + ' — ' + rules.join(' · ') + '. ' + check)
  }

  const beginner = subject === 'beginner'
  if (beginner && /\b(?:how|where) (?:can|do|should) i (?:register|join|apply|submit|sign up)\b/.test(q)) return
  const coding =
    /\b(cod(?:e|ing|er)|programming|programmer)\b/.test(q) &&
    (e || /\b(do i (?:need|have to)|must i|(?:is|are) .{0,30}required)\b/.test(q))
  if (beginner || coding || subject === 'skills') {
    if (e?.external) return respond('Check the required skills and eligibility on the organizer’s site. ' + check)
    if (e) {
      let code = ''
      if (e.noCode) code = 'No coding is required. '
      else if (coding && e.org) code = 'Check the coding rules with the organizer. '
      else if (coding) code = /source code/i.test(e.about) ? 'The brief asks for source code. ' : 'A no-code entry isn’t confirmed. '
      const advice = beginner
        ? 'Start with a small draft and compare it to the brief.'
        : 'These are suggestions. Check the rules for formal requirements.'
      return respond(`${code}Useful skills for ${e.title} include ${skills(e)}. ${advice}`)
    }
    const picks = starterPicks(matches().filter((item) => !coding || item.noCode))
    if (!picks.length && coding)
      return respond(
        'I couldn’t find an open match that confirms no coding is needed. Check the organizer’s rules.',
      )
    if (!picks.length)
      return respond('Look for a task you can practice in a small draft, then check its eligibility rules.')
    const examples = picks.map((item) => {
      const skill = skills(item).split(/,| and /)[0]
      return skill[0].toUpperCase() + skill.slice(1)
    })
    const intro = coding
      ? 'No coding is required for these briefs.'
      : beginner
        ? 'Start with a task you enjoy.'
        : 'Here’s one useful skill for each brief.'
    return respond(intro + ' Pick an event to see what you’d make.', picks, examples)
  }
}
