import { randomBytes } from 'node:crypto'
import { roles } from './teaming.js'

// These are suggestions only. Accepting a simulated invite creates a new,
// sign-in-free account for this one roster, never a shared demo account.
// prettier-ignore
const samples = [
  ['Mia Tran', 'Design', 'Weekends', 'Beginner-friendly', 'I sketch user flows and pair with first-time Figma users.'],
  ['Ken Pham', 'Design', 'Weeknights', 'Competitive', 'I turn wireframes into polished, clickable prototypes.'],
  ['Hana Le', 'Design', 'Daytime', 'Regular check-ins', 'I build accessible layouts and keep a shared design file.'],
  ['Tuan Vo', 'Coding', 'Weeknights', 'Regular check-ins', 'I build React demos and share a working preview every day.'],
  ['Nina Dao', 'Coding', 'Daytime', 'Beginner-friendly', 'I help teams wire up APIs and pair on first pull requests.'],
  ['Minh Ha', 'Coding', 'Weekends', 'Competitive', 'I like shipping small, tested prototypes under time pressure.'],
  ['Lily Ho', 'Research', 'Daytime', 'Competitive', 'I test product assumptions with short customer interviews.'],
  ['Khoa Dao', 'Research', 'Weekends', 'Regular check-ins', 'I turn survey responses into charts and a weekly readout.'],
  ['Ana Bui', 'Research', 'Weeknights', 'Beginner-friendly', 'I can plan your first usability test and help run it.'],
  ['Bao Nguyen', 'Business', 'Weekends', 'Beginner-friendly', 'I make pricing models and explain the assumptions behind them.'],
  ['Vy Duong', 'Business', 'Daytime', 'Regular check-ins', 'I track budgets and turn market research into launch plans.'],
  ['Sam Do', 'Business', 'Weeknights', 'Competitive', 'I stress-test market sizing and revenue projections.'],
  ['Huy Ly', 'Pitching', 'Weeknights', 'Regular check-ins', 'I lead timed rehearsals and keep the pitch deck up to date.'],
  ['Trang Huynh', 'Pitching', 'Weekends', 'Competitive', 'I sharpen demo scripts and practise tough judge questions.'],
  ['An Cao', 'Pitching', 'Daytime', 'Beginner-friendly', 'I coach first-time presenters and help simplify their story.'],
]

function demoCards(eid) {
  return samples.map(([name, role, time, style, bio], index) => ({
    id: 'demo:' + eid + ':' + index,
    eid,
    name,
    role,
    time,
    style,
    bio,
    simulated: true,
  }))
}

function card({ id, eid, name, preferences }) {
  const { role, time, want } = JSON.parse(preferences)
  const skill = roles.includes(want) && want !== 'Flexible'
  const bio = skill
    ? 'Looking for a teammate with ' + want.toLowerCase() + ' skills.'
    : want === 'Flexible'
      ? 'Open to different working styles.'
      : want === 'Regular check-ins'
        ? 'Looking for regular check-ins.'
        : 'Prefers a ' + want.toLowerCase() + ' team.'
  return { id, eid, name, role, time, style: skill ? 'Flexible' : want, bio, simulated: false }
}

export function recruiting({ run, get, all, check, checkedPreferences, simulateTeams, roster }) {
  function expire() {
    const now = Date.now()
    run('DELETE FROM discoverable WHERE expires<=?', now)
    run('DELETE FROM invitations WHERE expires<=? AND demo_uid IS NULL', now)
  }

  const demo = (eid) => (simulateTeams ? demoCards(eid) : [])
  // Only display names and chosen labels leave the server. A fresh, event-local
  // identifier prevents old links from working when someone opts in again.
  const available = (team, candidate = null) =>
    all(
      `SELECT p.id,p.uid,p.eid,u.name,p.preferences FROM discoverable p JOIN users u ON u.id=p.uid
     WHERE p.eid=? AND p.expires>? AND (? IS NULL OR p.id=?)
       AND NOT EXISTS(SELECT 1 FROM requests WHERE tid=? AND uid=p.uid)
       AND NOT EXISTS(SELECT 1 FROM invitations WHERE tid=? AND candidate=p.id)`,
      team.eid,
      Date.now(),
      candidate,
      candidate,
      team.id,
      team.id,
    )

  function snapshot(uid, teams, events) {
    const candidates = [],
      invitations = [],
      discoverable = []
    if (!uid) return { candidates, invitations, discoverable }

    const open = new Map(
      events.filter((e) => !e.external && e.max > 1 && e.closes > Date.now()).map((e) => [e.id, e]),
    )
    for (const t of teams) {
      t.invites = []
      const invites = all(
        `SELECT i.candidate AS id,i.demo_uid,u.name FROM invitations i LEFT JOIN users u ON u.id=i.uid
         WHERE i.tid=? AND i.declined=0 AND (i.demo_uid IS NOT NULL OR i.expires>?)`,
        t.id,
        Date.now(),
      )
      for (const member of t.members)
        if (invites.some((i) => i.demo_uid === member.id)) member.simulated = true
      const event = open.get(t.eid)
      if (!event || t.owner !== uid || t.registered || t.members.length >= event.max) continue

      const examples = demo(t.eid)
      for (const i of invites) {
        if (i.demo_uid) continue
        const sample = examples.find((p) => p.id === i.id)
        if (sample || i.name)
          t.invites.push({ id: i.id, name: sample?.name || i.name, simulated: !!sample })
      }
      candidates.push(
        ...available(t).map(card),
        ...examples.filter((p) => !invites.some((i) => i.id === p.id)),
      )
    }
    for (const row of all(
      'SELECT eid,preferences FROM discoverable WHERE uid=? AND expires>?',
      uid,
      Date.now(),
    ))
      if (open.has(row.eid)) discoverable.push({ eid: row.eid, ...JSON.parse(row.preferences) })
    for (const invite of all(
      `SELECT i.tid,i.eid,t.name,u.name AS captain,
         (SELECT count(*) FROM roster WHERE tid=i.tid) AS size
       FROM invitations i JOIN teams t ON t.id=i.tid JOIN users u ON u.id=t.owner
       WHERE i.uid=? AND i.declined=0 AND t.registered IS NULL AND i.expires>?`,
      uid,
      Date.now(),
    ))
      if (invite.size < open.get(invite.eid)?.max) invitations.push(invite)
    return { candidates, invitations, discoverable }
  }

  function discover(uid, event, team, body) {
    check(typeof body.on === 'boolean')
    if (!body.on) return hide(uid, event.id)
    check(
      !team && event.max > 1 && event.closes > Date.now(),
      'Only people without an entry can look for a team here.',
    )
    run(
      `INSERT INTO discoverable(eid,uid,id,preferences,expires) VALUES(?,?,?,?,?)
       ON CONFLICT(eid,uid) DO UPDATE SET preferences=excluded.preferences,expires=excluded.expires`,
      event.id,
      uid,
      randomBytes(16).toString('hex'),
      checkedPreferences(body.preferences),
      event.closes,
    )
  }

  // Deleting an opt-in record cascades to every invitation for that event.
  function hide(uid, eid) {
    run('DELETE FROM discoverable WHERE uid=? AND eid=?', uid, eid)
  }

  function clear(tid) {
    run('DELETE FROM invitations WHERE tid=? AND demo_uid IS NULL AND declined=0', tid)
  }

  function incoming(uid, eid, tid) {
    return get(
      `SELECT t.* FROM invitations i JOIN teams t ON i.tid=t.id
       WHERE i.uid=? AND i.eid=? AND i.tid=? AND i.declined=0 AND t.registered IS NULL AND i.expires>?`,
      uid,
      eid,
      tid,
      Date.now(),
    )
  }

  function respond(uid, body, add) {
    check(Number.isSafeInteger(body.tid))
    const team = incoming(uid, body.eid, body.tid)
    check(team, 'This invitation is no longer active.')
    if (body.op === 'acceptInvite') return add(uid, team)
    // Respect a decline even if the captain refreshes their recommendations.
    run('UPDATE invitations SET declined=1 WHERE tid=? AND uid=?', team.id, uid)
  }

  function manage(team, event, body, add) {
    check(body.tid === team.id, 'Choose your own team.', 403)
    if (body.op === 'removeDemoMember') {
      check(
        simulateTeams &&
          Number.isSafeInteger(body.uid) &&
          get('SELECT 1 FROM invitations WHERE tid=? AND demo_uid=?', team.id, body.uid),
        'Only simulated members can be removed.',
        403,
      )
      run('DELETE FROM roster WHERE tid=? AND uid=?', team.id, body.uid)
      run('DELETE FROM users WHERE id=? AND email IS NULL AND phone IS NULL', body.uid)
      return
    }
    const id = body.candidate
    check(typeof id === 'string')
    const sample = demo(team.eid).find((p) => p.id === id)
    const pending = get(
      'SELECT 1 FROM invitations WHERE tid=? AND candidate=? AND demo_uid IS NULL AND declined=0 AND expires>?',
      team.id,
      id,
      Date.now(),
    )
    if (body.op === 'cancelInvite') {
      check(pending, 'This invitation is no longer active.')
      run('DELETE FROM invitations WHERE tid=? AND candidate=?', team.id, id)
      return
    }
    check(roster(team.id).length < event.max, 'This team is full.')
    if (body.op === 'simulateInvite') {
      check(sample && pending, 'Only a pending demo invitation can be simulated.', 403)
      const uid = run('INSERT INTO users(name) VALUES(?)', sample.name).lastInsertRowid
      // Mark as accepted before add() clears pending invites for a full team.
      run('UPDATE invitations SET demo_uid=? WHERE tid=? AND candidate=?', uid, team.id, id)
      return add(uid, team)
    }
    const [recipient] = sample ? [] : available(team, id)
    check(sample || recipient, 'This person is no longer available.')
    const inserted = run(
      'INSERT OR IGNORE INTO invitations(tid,eid,candidate,uid,expires) VALUES(?,?,?,?,?)',
      team.id,
      team.eid,
      id,
      recipient?.uid ?? null,
      event.closes,
    )
    check(inserted.changes, 'This person has already been invited.')
  }

  return { expire, snapshot, discover, hide, clear, incoming, respond, manage }
}
