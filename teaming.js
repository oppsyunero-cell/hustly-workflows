// The interview runs in the tab. Only selected labels are shared on explicit submission.
export const roles = ['Design', 'Coding', 'Research', 'Business', 'Pitching', 'Flexible']
export const schedules = ['Weekends', 'Weeknights', 'Daytime', 'Flexible']
export const styles = ['Beginner-friendly', 'Regular check-ins', 'Competitive']
export const expectations = [...styles, ...roles]
const questions = {
  intent: [
    'Are you looking for new teammates on Hustly or joining people you already know?',
    ['Find new teammates', 'Team up with friends'],
  ],
  role: ['What would you like to contribute to the team?', roles],
  time: ['When do you prefer to work together? Times are local to Vietnam.', schedules],
  want: [
    'What matters most to you in a teammate? Pick a working style or a skill you need.',
    expectations,
  ],
}
export const pairingOptions = (stage) => questions[stage]?.[1] || []

function prompt(state, stage, prefix = '') {
  return { answer: prefix + questions[stage][0], pairing: { ...state, stage } }
}

export function startPairing(event, mode = 'find', tid) {
  const prefix =
    mode === 'discover'
      ? 'Let’s put together a profile for captains at ' +
        event.title +
        '. You can review it before you share it. '
      : mode === 'list'
        ? 'Let’s tell potential teammates about your team. '
        : event
          ? 'Let’s find a team for ' + event.title + '. '
          : 'Let’s find an open team. '
  return prompt({ eid: event?.id, mode, tid }, 'role', prefix)
}

const aliases = {
  Design: /design|figma|illustrat|\bux\b|\bui\b|artist/,
  Coding:
    /cod(e|ing)|developer|program|engineer|technical|python|javascript|front[ -]?end|back[ -]?end|\bdevs?\b/,
  Research: /research|interview|data|analy/,
  Business: /business|market(ing|er)|strateg(y|ist)|financ|sales/,
  Pitching: /pitch|present|public speak|storytell/,
  Weekends: /weekend|saturday|sunday/,
  Weeknights: /weeknight|evening|after (work|school)|at night/,
  Daytime: /daytime|during the day|morning|afternoon/,
  'Beginner-friendly': /beginner|friendly|mentor|learn|support|patient|newbie/,
  'Regular check-ins': /checks?[ -]?in|communicat|reliable|responsive|consistent|dependable/,
  Competitive: /competitive|win|ambitious|experienced|serious|skilled/,
  Flexible: /flexible|no preference|any(thing)?\b|unsure|not sure|open to|skip|don't mind/,
}

export function preference(options, q) {
  return options.find((v) => v.toLowerCase() === q) || options.find((v) => aliases[v].test(q))
}

function wantsMembers(q) {
  if (/\b(?:recruit|recruiting|fill (?:\w+ ){0,4}(?:spots?|seats?|roles?))\b/.test(q)) return true
  if (
    /\b(?:who|which person) (?:can|could|should) (?:i|we) invite|(?:people|candidates?|members?) (?:i|we) (?:can|could|should) invite\b/.test(
      q,
    )
  )
    return true
  if (/\b(?:we|our team) (?:have|has) room for (?:one|another|\d+)\b/.test(q)) return true
  if (
    /\b(?:do i|do we|will i) need\b|(?:events?|competitions?) (?:are |is )?(?:looking for|need)|show (?:me )?(?:all )?(?:my|our) (?:team )?members/.test(
      q,
    )
  )
    return false

  const request = q.match(
    /\b(?:find|recommend|match|suggest|show|needs?|want|looking for|search for|seeking|add|invite|bring in|hire|get|short|missing)\b/,
  )
  if (!request) return false
  const asked = q.slice(request.index)
  const captain = /\b(?:we|(?:my|our) (?:(?:own|existing|current) )?team|captain|more|another|extra)\b/.test(q)
  if (
    captain &&
    /\b(?:team ?mates?|partners?|collaborators?|one more|someone|person|people|extra hand|replacement)\b/.test(
      asked,
    )
  )
    return true
  if (/\bsomeone\b/.test(asked) && preference(roles.slice(0, -1), asked)) return true
  return (
    /\b(?:members?|candidates?|designers?|developers?|devs?|programmers?|coders?|engineers?|researchers?|analysts?|marketers?|strategists?|presenters?|pitchers?)\b/.test(
      asked,
    ) ||
    /\b(?:invite|recommend|suggest|show|add|find) (?:me )?(?:\w+ )?(?:people|someone|person)\b/.test(
      asked,
    ) ||
    /\b(?:need|want|looking for) (?:\w+ )?people\b/.test(asked)
  )
}

export function teamIntent(text) {
  const q = text.toLowerCase().replaceAll('’', "'")
  // A sender shares the invite privately. A recipient enters it in the join form.
  if (/\b[a-f0-9]{12}\b/.test(q)) return 'code'
  const negative = /(?:don't have|no|without|haven't got|do not have) (?:any |an? |my )?/
  const noFriends = new RegExp(negative.source + 'friends?').test(q)
  const noInvite =
    new RegExp(negative.source + '(?:invite|team code)').test(q) ||
    (/team|join/.test(q) && new RegExp(negative.source + 'code').test(q))
  const known =
    /\bfriends?\b|classmates?|colleagues?|co-?workers?|(?:people|someone|person) (?:i|we) (?:already )?know|(?:not on|not using|doesn't use|without an account on) (?:the platform|hustly)|(?:outside (?:of )?|off[ -])(?:the platform|platform|the site|hustly)|private (?:team|group)|(?:already )?know (?:my|our) teammates/
  if (
    !noFriends &&
    known.test(q) &&
    /\b(?:send|share|give|copy) (?:my |our |the |an? )?(?:invite|code)\b/.test(q)
  )
    return 'friends'
  if (
    !noInvite &&
    /\b(?:i have|i've got|sent me|gave me|shared|received) (?:an? |the |their )?(?:team )?(?:invite|code)\b/.test(
      q,
    )
  )
    return 'code'
  if (!noFriends && known.test(q))
    return !noInvite && /(?:gave|sent|join (?:my|their)|code|received|invite me)/.test(q) ? 'code' : 'friends'
  if (/\b(?:how many|maximum|minimum|team size|how big|number of|how large)\b/.test(q)) return
  if (!noInvite && /(?:invite|private|team(?:'s)?) code|join (?:with|by) code/.test(q))
    return 'code'

  const noTeam = new RegExp(negative.source + '(?:team|partner)').test(q)
  if (
    noTeam &&
    /\b(?:solo|alone|myself|on my own|individual|enter|apply|register|participate|compete|events?|competitions?)\b/.test(
      q,
    )
  )
    return
  // "Teams looking for members" is a seeker. "My team needs members" is a captain.
  if (
    /\b(?:find|join|looking for|match me with) (?:an? )?(?:existing|open|public|their) (?:team|group)\b/.test(
      q,
    ) ||
    /\b(?:find|join|looking for|match me with) an? (?:team|group)\b.*\b(?:members?|people|recruiting)\b/.test(
      q,
    ) ||
    (/\bteams? (?:that |who |are |is |still )*(?:looking for|needs?|recruiting|hiring|seeking|accept|taking)\b/.test(
      q,
    ) &&
      !/\b(?:my|our|the) (?:own )?team\b/.test(q)) ||
    /people to team up with|(?:be|get) matched with/.test(q)
  )
    return 'find'
  if (/\b(?:start|make|create) (?:a |my |our )?(?:new |own )?(?:team|group)\b/.test(q)) return
  if (wantsMembers(q)) return 'recruit'
  if (/already (?:have|know|formed) (?:my |a |our )?team|my own team/.test(q)) return 'friends'
  const looking =
    /(?:find|looking for|need|meet|match|seeking|search for|want)\b.{0,35}\b(?:team ?mates?|partners?|a team|teams\b|collaborators?|a group|new people|people to team)|match me|request to join|open teams|public teams|looking to team up/.test(
      q,
    )
  if (
    /join a team/.test(q) &&
    !noInvite &&
    !noFriends &&
    !/new|public|open|match me|on hustly/.test(q)
  )
    return 'intent'
  if (looking || noInvite || noFriends || noTeam) return 'find'
  if (
    /team[ -]?up|join (?:a |the |some )?(?:team|group)|form a team|pair up|teaming up|teammates?|team ?mates|team ?match/.test(
      q,
    )
  )
    return 'intent'
}

export function teamReply(message, event, available, inferred) {
  const intent = teamIntent(message) || inferred
  if (!intent || intent === 'none') return
  if (event?.max === 1 || event?.external || event?.closes <= Date.now())
    return {
      answer:
        event.title +
        ' isn’t open to team requests on Hustly. Choose another team event or ask me to find teammates across events.',
    }
  if (intent === 'find') return startPairing(event)
  if (intent === 'recruit')
    return {
      recruit: true,
      eid: event?.id,
      answer: 'Choose a team you captain and I’ll help you find members to invite.',
    }
  const respond = (answer, ...keys) => {
    const target = keys.find((key) => available.has(key)) || null
    return { answer, target, label: target?.startsWith('event:') ? event.title : target }
  }
  if (intent === 'intent') return prompt({ eid: event?.id }, 'intent')
  if (available.has('Copy'))
    return respond('Choose Copy and share your invite privately with your friends.', 'Copy')
  if (available.has('Public listing'))
    return respond(
      'Turn off public listing and create your team. Share the invite code privately with your friends.',
      'Public listing',
    )
  if (intent === 'code')
    return respond(
      'Open your competition, choose Join a team and enter the captain’s invite code in the form. Keep the code out of chat.',
      'Invite code',
      'Join a team',
      event && 'event:' + event.id,
      'Search competitions',
    )
  return respond(
    'Open your competition and choose Create team. Leave public listing off and share the invite code privately. If a friend already created the team, use Join a team with their code.',
    'Team name',
    'Create team',
    'Invite code',
    'Join a team',
    event && 'event:' + event.id,
    'Search competitions',
  )
}

export function advancePairing(state, message, event, available) {
  const q = message.toLowerCase().replaceAll('’', "'")
  const intent = teamIntent(q)
  if (intent === 'friends' || intent === 'code' || /^(friends?|people i know|my friends?)$/.test(q))
    return teamReply(message, event, available, 'friends')
  if (/^(stop|cancel|never mind|nevermind)$/.test(q))
    return { answer: 'Stopped. No request was sent.' }
  if (state.stage === 'intent') {
    if (intent === 'recruit') return teamReply(message, event, available)
    if (intent === 'find' || /new|hustly|public|strangers/.test(q)) return startPairing(event)
    return prompt(state, 'intent')
  }
  if (/\b(?:no|not|without|can't|cannot|don't)\b/.test(q) && !aliases.Flexible.test(q))
    return prompt(state, state.stage, 'Pick a positive preference or choose Flexible. ')
  const value = preference(pairingOptions(state.stage), q)
  if (!value)
    return prompt(state, state.stage, 'Choose one of the options below, or pick Flexible. ')
  const updated = { ...state, [state.stage]: value }
  if (state.stage === 'role') return prompt(updated, 'time')
  if (state.stage === 'time') return prompt(updated, 'want')
  return {
    answer:
      state.mode === 'list'
        ? 'Review these preferences before you list your team publicly.'
        : state.mode === 'discover'
          ? 'Review your profile before you let captains for this event invite you.'
          : 'Choose a team to review its members and request a spot.',
    pairing: { ...updated, stage: 'ready' },
  }
}

export const profileOf = ({ role, time, want }) => ({ role, time, want })

export function rankTeams(state, pool, events, teams, pending) {
  const eligible = new Map(
    events
      .filter(
        (e) =>
          (!state.eid || e.id === state.eid) &&
          !e.external &&
          e.closes > Date.now() &&
          !teams.some((t) => t.eid === e.id),
      )
      .map((e) => [e.id, e]),
  )
  return pool
    .filter((t) => t.size < eligible.get(t.eid)?.max && !pending.some((p) => p.id === t.id))
    .map((t) => {
      const { time, need, style, people } = t.info || {}
      const reasons = []
      if (time && time !== 'Flexible' && time === state.time) reasons.push(time)
      if (state.role !== 'Flexible' && need === state.role)
        reasons.push('Needs ' + need.toLowerCase())
      if (
        state.want !== 'Flexible' &&
        (style === state.want || people?.some((p) => p.role === state.want))
      )
        reasons.push(state.want)
      return { ...t, event: eligible.get(t.eid), reasons }
    })
    .sort(
      (a, b) =>
        Number(b.id === state.tid) - Number(a.id === state.tid) ||
        b.reasons.length - a.reasons.length ||
        a.id - b.id,
    )
    .slice(0, 3)
}
