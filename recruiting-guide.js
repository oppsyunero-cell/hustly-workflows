// Keep captain needs, rosters and invitation choices in the current tab.
import { roles, schedules, styles, preference, teamIntent, teamReply } from './teaming.js'

const prompts = {
  need: ['Which skill would help your team most?', roles],
  time: ['When will your team work together? Times are local to Vietnam.', schedules],
  style: ['What do you expect from a teammate?', [...styles, 'Flexible']],
}
export const recruitOptions = (stage) => prompts[stage]?.[1] || []

export function recruitable(data, eid) {
  if (!data.user) return []
  return data.teams.filter((team) => {
    if (eid && team.eid !== eid) return false
    if (team.owner !== data.user.id || team.registered || team.solo) return false
    const event = data.events.find((e) => e.id === team.eid)
    return event && !event.external && event.closes > Date.now() && team.members.length < event.max
  })
}

function teamPreferences(team) {
  return typeof team.preferences === 'string'
    ? JSON.parse(team.preferences)
    : team.preferences || {}
}

export function rankCandidates(state, data) {
  const team = recruitable(data, state.eid).find((t) => t.id === state.tid)
  if (!team) return []
  // The server supplies opt-in profiles only, omitting existing members and requests.
  const seen = new Set(team.invites?.map((i) => i.id))
  const captainRole = teamPreferences(team).role
  const matches = []
  for (const person of data.candidates) {
    if (person.eid !== team.eid || seen.has(person.id)) continue
    seen.add(person.id)
    const reasons = []
    let score = 0
    // A requested role outweighs both timing and style. Flexible is never an exact match.
    if (state.need !== 'Flexible' && person.role === state.need) {
      score += 6
      reasons.push(person.role)
    } else if (
      state.need === 'Flexible' &&
      captainRole &&
      captainRole !== 'Flexible' &&
      person.role !== 'Flexible' &&
      person.role !== captainRole
    ) {
      score += 1
      reasons.push('Complements ' + captainRole.toLowerCase())
    }
    if (state.time !== 'Flexible' && person.time === state.time) {
      score += 3
      reasons.push(person.time)
    } else if (state.time !== 'Flexible' && person.time === 'Flexible') {
      score += 1
      reasons.push('Flexible hours')
    }
    if (state.style !== 'Flexible' && person.style === state.style) {
      score += 2
      reasons.push(person.style)
    }
    matches.push({ person, reasons, score })
  }
  return matches
    .sort(
      (a, b) => b.score - a.score || Number(!!a.person.simulated) - Number(!!b.person.simulated),
    )
    .slice(0, 3)
    .map(({ person, reasons }) => ({ ...person, reasons }))
}

function ask(state, team, data) {
  const stage = Object.keys(prompts).find((key) => !state[key]) || 'ready'
  const pairing = { ...state, stage }
  if (stage !== 'ready') return { answer: team.name + ' · ' + prompts[stage][0], pairing }
  const matches = rankCandidates(pairing, data)
  // Keep the positions stable after an invite. Look up each profile again
  // when displaying it, so a withdrawn profile is no longer actionable.
  pairing.matches = matches.map((p) => p.id)
  const chosen = [state.need, state.time, state.style].filter((value) => value !== 'Flexible')
  const partial = matches.some((p) => chosen.some((value) => !p.reasons.includes(value)))
  const answer = !matches.length
    ? 'No more available members for ' +
      team.name +
      '. Check pending invitations or share your invite code privately with someone you know.'
    : 'Choose who to invite to ' +
      team.name +
      '. ' +
      (partial
        ? 'Some are partial matches. Matching preferences are highlighted.'
        : 'They’ll join only if they accept.')
  return { answer, pairing }
}

function selectTeam(state, team, data, reset) {
  const { time, want } = reset ? {} : teamPreferences(team)
  return ask(
    {
      ...state,
      eid: team.eid,
      tid: team.id,
      need: state.need || (roles.includes(want) ? want : undefined),
      time: state.time || time,
      style: state.style || (styles.includes(want) ? want : undefined),
    },
    team,
    data,
  )
}

function privateReply(message, data, eid, available) {
  const intent = teamIntent(message)
  if (intent === 'friends' && !available.has('Copy') && recruitable(data, eid).length) {
    const target = available.has('My teams') ? 'My teams' : null
    return {
      answer:
        'Open your team in My teams. Choose Copy and share your invite code privately with your friends.',
      target,
      label: target,
    }
  }
  if (intent === 'friends' || intent === 'code')
    return teamReply(
      message,
      data.events.find((e) => e.id === eid),
      available,
    )
}

// Extract only explicit preferences. The captain's own skills and the competition
// title (e.g. Code the City) need not describe the skill they are looking for.
function preferences(message, current) {
  const q = message.toLowerCase().replaceAll('’', "'")
  const request = q
    .split(/\b(?:need[s]?|want|looking for|seeking|recruit|find|invite|add)\b/)
    .at(-1)
  const answers = {}
  for (const stage of Object.keys(prompts)) {
    const options = recruitOptions(stage)
    const value = preference(options, stage === 'need' ? request : q)
    if (value === 'Flexible' && current !== stage) continue
    if (value && (!/\b(?:no|not|without|can't|cannot|don't)\b/.test(q) || value === 'Flexible'))
      answers[stage] = value
  }
  return answers
}

export function recruitReply(message, data, eid, tid, available = new Map(), reset = false) {
  const bypass = privateReply(message, data, eid, available)
  if (bypass) return bypass
  const respond = (answer, ...keys) => {
    const target = keys.find((key) => available.has(key)) || null
    return { answer, target, label: target }
  }
  if (!data.user)
    return respond(
      'Sign in and open a team you captain or create one. Choose Find members to see who’s available.',
      'Sign in',
      'Create team',
    )
  const teams = recruitable(data, eid).filter((team) => !tid || team.id === tid)
  const event = data.events.find((e) => e.id === eid)
  if (!teams.length) {
    const team = data.teams.find((t) => (tid ? t.id === tid : t.eid === eid))
    if (event?.external || event?.max === 1 || event?.closes <= Date.now())
      return respond(
        'This competition isn’t open to team invitations on Hustly. Try another team event.',
        'Explore',
      )
    if (team?.registered)
      return respond(
        'Registration locked this roster. You can recruit for another open team.',
        'My teams',
      )
    if (team && team.owner !== data.user.id)
      return respond(
        'Only the captain can invite members. Ask your captain to choose Find members on your team.',
        'My teams',
      )
    if (team && team.members.length >= event?.max)
      return respond(
        'This team is full. Review your roster before registering.',
        'Register team',
        'My teams',
      )
    if (tid || (!eid && data.teams.length))
      return respond(
        'You need an open spot on a team you captain. Check My teams or create a new team.',
        'My teams',
        'Explore',
      )
    return respond(
      'Open a competition and choose Create team to become its captain. Then choose Find members to review people and invite them.',
      'Create team',
      'Team name',
      'Search competitions',
      'Explore',
    )
  }
  const text = event ? message.toLowerCase().replace(event.title.toLowerCase(), '') : message
  const state = { mode: 'recruit', eid, ...preferences(text) }
  if (teams.length > 1)
    return { answer: 'Which team needs a new member?', pairing: { ...state, stage: 'captain' } }
  return selectTeam(state, teams[0], data, reset)
}

// Names, preferences and pending invitations stay in this tab. A typed
// invitation only identifies the card. The captain still has to click Invite.
export function shortlistReply(state, message, data, available) {
  const q = message.toLowerCase()
  const bypass = privateReply(message, data, state.eid, available)
  if (bypass) return bypass
  const team = recruitable(data, state.eid).find((t) => t.id === state.tid)
  if (!team) return
  const items = state.matches.map(
    (id) =>
      data.candidates.find((p) => p.id === id && p.eid === team.eid) ||
      team.invites.find((p) => p.id === id),
  )
  const named = items.find((p) => p && q.includes(p.name.toLowerCase()))
  const ordinal = q.match(/\b(first|second|third|[123])\b/)?.[1]
  const request =
    /^(?:please )?(?:invite|send|pick|choose|who|why|which (?:one|person|candidate)|tell me about|the )\b|^#?[123]$/.test(
      q,
    )
  if (
    !named &&
    (!request ||
      /\b(?:prizes?|payout|competition|event|money|deadline|skills?|invites|invitations?)\b/.test(
        q,
      ))
  )
    return
  const index = ['first', 'second', 'third'].indexOf(ordinal)
  const candidate =
    named ||
    items[index >= 0 ? index : Number(ordinal) - 1] ||
    (/\b(?:why|best|who)\b/.test(q) && items.find((p) => p?.role))
  const pairing = { ...state, focus: candidate?.id }
  if (!candidate)
    return {
      answer: 'Choose Invite on the card of the person you want to ask. No invitation was sent.',
      pairing,
    }
  if (!candidate.role)
    return { answer: 'Your invitation to ' + candidate.name + ' is already pending.', pairing }
  const fit = [candidate.role, candidate.time, candidate.style].filter(
    (v, i) => v !== 'Flexible' && v === [state.need, state.time, state.style][i],
  )
  const reason = fit.length ? ' matches on ' + fit.join(' · ') : ' is an available alternative'
  return {
    answer: candidate.name + reason + '. Choose Invite on their card to send the invitation.',
    pairing,
  }
}

export function advanceRecruit(state, message, data, available = new Map()) {
  const q = message.trim().toLowerCase()
  if (/^(stop|cancel|never ?mind)$/.test(q)) return { answer: 'Stopped looking for members.' }
  const bypass = privateReply(message, data, state.eid, available)
  if (bypass) return bypass
  const teams = recruitable(data, state.eid)
  if (state.stage === 'captain') {
    if (!teams.length) return recruitReply('', data, state.eid, undefined, available)
    const ordinal = ['first', 'second', 'third'].indexOf(q)
    const selected =
      teams[ordinal >= 0 ? ordinal : Number(q) - 1] || teams.find((t) => t.name.toLowerCase() === q)
    if (selected) return selectTeam(state, selected, data)
    return { answer: 'Choose one of your open teams below.', pairing: state }
  }
  const team = teams.find((t) => t.id === state.tid)
  if (!team) return recruitReply('', data, state.eid, state.tid, available)
  const answers = preferences(q, state.stage)
  if (!Object.keys(answers).length)
    return { answer: 'Pick an option below or choose Flexible.', pairing: state }
  return ask({ ...state, ...answers }, team, data)
}
