import http from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import {
  createHash,
  randomBytes,
  randomInt,
  createHmac,
  timingSafeEqual,
} from 'node:crypto'
import { readFileSync, existsSync, mkdirSync } from 'node:fs'
import { resolve, extname } from 'node:path'

import { catalog } from './events.js'
import { recruiting } from './recruiting.js'
import { chat } from './guide.js'
import { demoTeams, demoByKey } from './demo-teams.js'
import { roles, schedules, expectations } from './teaming.js'
import { z } from 'zod'
import * as ai from './organizer.js'
const env = process.env,
  port = Number(env.PORT || 4173)
const base =
  env.APP_ORIGIN || env.RENDER_EXTERNAL_URL || 'http://127.0.0.1:' + port
const secure = base.startsWith('https://')
const smtp = Boolean(env.SMTP_HOST),
  demo = !smtp
// PUBLIC_DEMO=1 allows the on-screen code mode on a public URL, for a hackathon prototype
// that only holds fictional data. Anyone can sign in as any address in this mode.
if (
  demo &&
  env.PUBLIC_DEMO !== '1' &&
  (env.NODE_ENV === 'production' ||
    env.APP_ORIGIN ||
    env.SMTP_USER ||
    env.SMTP_PASS)
)
  throw Error('Configure SMTP and MAIL_FROM before deployment.')
if (smtp && !env.MAIL_FROM) throw Error('Missing MAIL_FROM')
if (env.NODE_ENV === 'production' && !secure)
  throw Error('Use an HTTPS APP_ORIGIN')
const mail =
  smtp &&
  (await import('nodemailer')).default.createTransport({
    host: env.SMTP_HOST,
    port: +(env.SMTP_PORT || 587),
    secure: env.SMTP_PORT === '465',
    requireTLS: true,
    auth: env.SMTP_USER
      ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
      : undefined,
    connectionTimeout: 10000,
    socketTimeout: 20000,
  })
mkdirSync('data', { recursive: true })
const db = new DatabaseSync(
  env.DB_PATH || 'data/' + (demo ? 'sandbox' : 'members') + '.sqlite',
)
db.exec(`
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS config(epoch INTEGER);
CREATE TABLE IF NOT EXISTS guide_usage(day TEXT PRIMARY KEY,calls INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS ai_usage(day TEXT PRIMARY KEY,calls INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,name TEXT,tags TEXT DEFAULT '[]');
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,uid INTEGER REFERENCES users,expires INTEGER);
CREATE TABLE IF NOT EXISTS saved(uid INTEGER REFERENCES users,eid TEXT,PRIMARY KEY(uid,eid));
CREATE TABLE IF NOT EXISTS teams(id INTEGER PRIMARY KEY,eid TEXT,name TEXT,owner INTEGER REFERENCES users,code TEXT UNIQUE,public INTEGER,registered INTEGER,entry TEXT,submitted INTEGER, UNIQUE(eid,id));
CREATE TABLE IF NOT EXISTS roster(uid INTEGER REFERENCES users,eid TEXT,tid INTEGER,PRIMARY KEY(uid,eid),FOREIGN KEY(eid,tid) REFERENCES teams(eid,id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS requests(uid INTEGER REFERENCES users,tid INTEGER REFERENCES teams ON DELETE CASCADE,PRIMARY KEY(uid,tid));
CREATE TABLE IF NOT EXISTS discoverable(
  eid TEXT,uid INTEGER REFERENCES users,id TEXT UNIQUE,preferences TEXT,expires INTEGER,
  PRIMARY KEY(eid,uid)
);
CREATE TABLE IF NOT EXISTS invitations(
  eid TEXT,tid INTEGER,candidate TEXT,uid INTEGER,declined INTEGER DEFAULT 0,expires INTEGER,
  demo_uid INTEGER REFERENCES users ON DELETE CASCADE,
  PRIMARY KEY(tid,candidate),
  FOREIGN KEY(eid,uid) REFERENCES discoverable(eid,uid) ON DELETE CASCADE,
  FOREIGN KEY(eid,tid) REFERENCES teams(eid,id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS invited_user ON invitations(uid,eid);
CREATE TABLE IF NOT EXISTS listings(id INTEGER PRIMARY KEY,owner INTEGER REFERENCES users,brief TEXT,draft TEXT,published INTEGER,updated INTEGER,screened INTEGER);
CREATE TABLE IF NOT EXISTS reviews(tid INTEGER PRIMARY KEY REFERENCES teams ON DELETE CASCADE,json TEXT,override INTEGER);
CREATE TABLE IF NOT EXISTS questions(id INTEGER PRIMARY KEY,eid TEXT,uid INTEGER REFERENCES users,q TEXT,a TEXT,by TEXT,escalated INTEGER,at INTEGER);
`)
const run = (s, ...p) => db.prepare(s).run(...p),
  get = (s, ...p) => db.prepare(s).get(...p),
  all = (s, ...p) => db.prepare(s).all(...p)
if (!get('SELECT * FROM config'))
  run('INSERT INTO config VALUES(?)', Date.now())
if (!get("SELECT name FROM pragma_table_info('users') WHERE name='phone'"))
  db.exec('ALTER TABLE users ADD COLUMN phone TEXT')
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS users_phone ON users(phone)')
if (!get("SELECT name FROM pragma_table_info('teams') WHERE name='solo'"))
  db.exec('ALTER TABLE teams ADD COLUMN solo INTEGER DEFAULT 0')
if (!get("SELECT name FROM pragma_table_info('teams') WHERE name='pitch'"))
  db.exec(
    'ALTER TABLE teams ADD COLUMN pitch TEXT; ALTER TABLE teams ADD COLUMN sample INTEGER DEFAULT 0',
  )
if (!get("SELECT name FROM pragma_table_info('questions') WHERE name='source_field'"))
  db.exec('ALTER TABLE questions ADD COLUMN source_field TEXT; ALTER TABLE questions ADD COLUMN quote TEXT')
if (!get("SELECT name FROM pragma_table_info('teams') WHERE name='fixture'")) {
  db.exec('ALTER TABLE teams ADD COLUMN fixture TEXT; CREATE UNIQUE INDEX team_fixture ON teams(fixture)')
}
for (const table of ['teams', 'requests']) {
  if (!get(`SELECT name FROM pragma_table_info('${table}') WHERE name='preferences'`))
    db.exec(`ALTER TABLE ${table} ADD COLUMN preferences TEXT`)
}
const simulateTeams = demo && env.SEED_DEMO === '1'
const preferences = z.object({
  role: z.enum(roles),
  time: z.enum(schedules),
  want: z.enum(expectations),
}).strict()
function checkedPreferences(value) {
  const result = preferences.safeParse(value)
  check(result.success, 'Choose your team preferences with the guide first.')
  return JSON.stringify(result.data)
}
const fixed = catalog(get('SELECT * FROM config').epoch)
const kinds = [...new Set(fixed.map((e) => e.type))]
// Organizer listings become events once published. Their ids start with L.
function eventOf(l) {
  const d = JSON.parse(l.draft)
  return {
    id: 'L' + l.id,
    title: d.title,
    host: d.host,
    type: d.type,
    location: d.location || 'Online',
    min: d.min,
    max: d.max,
    closes: ai.endOf(d.registration_deadline),
    round: ai.endOf(d.submission_deadline),
    prize: d.prize,
    currency: d.currency ?? 'VND',
    about: d.summary,
    art: ai.ART[l.id % ai.ART.length],
    org: true,
    details: {
      eligibility: d.eligibility,
      timeline: d.timeline,
      judging: d.judging,
      faq: d.faq,
    },
  }
}
const allEvents = () =>
  fixed.concat(
    all('SELECT * FROM listings WHERE published IS NOT NULL ORDER BY id').map(
      eventOf,
    ),
  )
const mine = (uid, lid) => {
  const l = get('SELECT * FROM listings WHERE id=? AND owner=?', lid, uid)
  check(l, 'Listing not found.', 404)
  return l
}
const entries = (eid) =>
  all(
    'SELECT t.*,r.json,r.override FROM teams t LEFT JOIN reviews r ON r.tid=t.id WHERE t.eid=? AND t.submitted IS NOT NULL ORDER BY t.submitted',
    eid,
  )
const hash = (v) => createHash('sha256').update(v).digest('hex')
const random = () => randomBytes(32).toString('hex')
const key = random(),
  digest = (identifier, id, otp) =>
    createHmac('sha256', key)
      .update(JSON.stringify([identifier, id, otp]))
      .digest()
const codes = new Map(),
  limits = new Map()
function check(v, error = 'Invalid request.', status = 400) {
  if (!v) throw Object.assign(Error(error), { status })
}
function signInIdentifier(b) {
  const byPhone = Object.hasOwn(b, 'phone')
  check(
    byPhone !== Object.hasOwn(b, 'email'),
    'Provide exactly one email or phone number.',
  )
  if (byPhone) {
    check(demo, 'SMS sign-in is not available yet.')
    const phone = typeof b.phone === 'string' ? b.phone.trim() : ''
    check(
      /^(?:0|\+84)[1-9]\d{8,9}$/.test(phone),
      'Enter a valid Vietnamese phone number, such as 0912345678 or +84912345678.',
    )
    return { column: 'phone', identifier: phone.replace(/^0/, '+84') }
  }
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : ''
  check(
    email.length <= 254 &&
      /^[a-z0-9_+.'%-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email),
    'Enter a valid email.',
  )
  return { column: 'email', identifier: email }
}
function rate(k, n, ms) {
  const now = Date.now(),
    times = (limits.get(k) || []).filter((t) => t > now - ms)
  check(times.length < n, 'Too many attempts. Please wait and try again.', 429)
  limits.set(k, [...times, now])
}
const aiLimit = /^\d+$/.test(env.AI_DAILY_LIMIT) ? Number(env.AI_DAILY_LIMIT) : 300
const aiLimitMessage = "Today's AI demo limit is reached; try again tomorrow"
let aiInFlight = 0
async function liveOrganizer(system, content, schema, effort) {
  const day = ai.today()
  check(aiLimit > 0, aiLimitMessage, 429)
  if (aiInFlight >= 3) {
    check((get('SELECT calls FROM ai_usage WHERE day=?', day)?.calls || 0) < aiLimit, aiLimitMessage, 429)
    check(false, 'AI is busy, try again in a moment', 429)
  }
  // Reserve one attempt atomically, including failures. SDK retries would bypass this counter.
  const reserved = run(
    `INSERT INTO ai_usage VALUES(?,1)
     ON CONFLICT(day) DO UPDATE SET calls=calls+1 WHERE calls<?`,
    day, aiLimit,
  )
  check(reserved.changes, aiLimitMessage, 429)
  aiInFlight++
  try {
    return await ai.call(system, content, schema, effort, undefined, { maxRetries: 0 })
  } finally {
    aiInFlight--
  }
}
const guideLimit = /^\d+$/.test(env.GUIDE_DAILY_LIMIT) ? Number(env.GUIDE_DAILY_LIMIT) : 2000
let guideInFlight = 0
async function liveChat(...args) {
  const day = ai.today()
  if (!guideLimit) return null
  if (guideInFlight >= 4) {
    if (get('SELECT calls FROM guide_usage WHERE day=?', day)?.calls >= guideLimit) return null
    check(false, 'Ask Hustly is busy, try again in a moment', 429)
  }
  // Count attempted provider calls, including failures and disconnects.
  const reserved = run(
    `INSERT INTO guide_usage VALUES(?,1)
     ON CONFLICT(day) DO UPDATE SET calls=calls+1 WHERE calls<?`,
    day, guideLimit,
  )
  if (!reserved.changes) return null
  guideInFlight++
  try {
    return await ai.call(...args)
  } finally {
    guideInFlight--
  }
}
setInterval(() => {
  for (const [k, c] of codes) if (c.until < Date.now()) codes.delete(k)
  for (const [k, t] of limits)
    if (t.at(-1) < Date.now() - 3600000) limits.delete(k)
  run('DELETE FROM sessions WHERE expires<?', Date.now())
  recruitingService.expire()
}, 60000).unref()
const roster = (id) =>
  all(
    'SELECT u.id,u.name FROM users u JOIN roster r ON r.uid=u.id WHERE r.tid=? ORDER BY r.rowid',
    id,
  )
const own = (uid, eid) =>
  get(
    'SELECT t.* FROM teams t JOIN roster r ON r.tid=t.id WHERE r.uid=? AND r.eid=?',
    uid,
    eid,
  )
const recruitingService = recruiting({
  run, get, all, check, checkedPreferences, simulateTeams, roster,
})
recruitingService.expire()
function listing(l) {
  const d = JSON.parse(l.draft),
    eid = 'L' + l.id
  d.currency ??= 'VND'
  d.rules ??= ''
  d.conflicts ??= []
  return {
    id: l.id,
    eid: l.published ? eid : null,
    status: l.published ? 'published' : 'draft',
    brief: l.brief,
    updated: l.updated,
    draft: d,
    checks: l.published ? ai.structuralChecks(d) : ai.checks(d),
    screened: l.screened,
    entries: entries(eid).map((t) => {
      const r = t.json && JSON.parse(t.json)
      return {
        tid: t.id,
        team: t.name,
        members: roster(t.id).map((m) => m.name),
        link: t.entry,
        pitch: t.pitch,
        submitted: t.submitted,
        sample: !!t.sample || !!get(
          'SELECT 1 FROM invitations WHERE tid=? AND demo_uid IS NOT NULL', t.id,
        ),
        review:
          r || t.override != null
            ? {
                scores: r?.scores || [],
                summary: r?.summary || '',
                flags: r?.flags || [],
                total: r ? ai.total(d.judging, r.scores) : null,
                override: t.override ?? null,
              }
            : null,
      }
    }),
    questions: all(
      'SELECT q.id,q.uid,u.name,q.q,q.a,q.by,q.source_field,q.quote,q.escalated,q.at FROM questions q JOIN users u ON u.id=q.uid WHERE q.eid=? ORDER BY q.at DESC,q.id DESC',
      eid,
    ).map((q) => ({ ...q, escalated: !!q.escalated })),
  }
}
function listedTeam({fixture, preferences, ...team}) {
  const sample = simulateTeams && demoByKey.get(fixture)
  if (sample) {
    const {time, need, style, people} = sample
    return {...team, simulated: true, info: {time, need, style, people}}
  }
  if (!preferences) return team
  const {role, time, want} = JSON.parse(preferences)
  const skill = roles.includes(want)
  return {...team, info: { time, need: skill ? want : null, style: skill ? null : want,
    people: [{ name: 'Captain', role }] }}
}
function snapshot(u) {
  const uid = u?.id || 0, events = allEvents()
  const teams = all(
    'SELECT t.* FROM teams t JOIN roster r ON t.id=r.tid WHERE r.uid=?',
    uid,
  ).map((t) => ({
    ...t,
    code: t.owner === uid && !t.registered ? t.code : undefined,
    members: roster(t.id),
    requests:
      t.owner === uid
        ? all(
            'SELECT u.name,u.id,r.preferences FROM requests r JOIN users u ON r.uid=u.id WHERE r.tid=?',
            t.id,
          ).map(r => ({...r, preferences: JSON.parse(r.preferences)}))
        : [],
  }))
  const pool = all(
    'SELECT t.id,t.name,t.eid,t.fixture,t.preferences,count(*) as size FROM teams t JOIN roster r ON t.id=r.tid WHERE t.public=1 AND t.registered IS NULL AND (t.fixture IS NULL OR ?) GROUP BY t.id',
    +simulateTeams,
  ).map(listedTeam)
  const pending = all(
    'SELECT t.id,t.eid,t.name,t.fixture FROM requests r JOIN teams t ON r.tid=t.id WHERE r.uid=?',
    uid,
  ).map(({fixture,...r}) => ({...r, simulated: simulateTeams && demoByKey.has(fixture)}))
  return {
    events,
    ...recruitingService.snapshot(uid, teams, events),
    ai: ai.live ? 'live' : 'simulated',
    aiProvider: ai.provider,
    listings: all(
      'SELECT * FROM listings WHERE owner=? ORDER BY updated DESC',
      uid,
    ).map(listing),
    asked: all(
      'SELECT id,eid,q,a,by,source_field,quote,escalated,at FROM questions WHERE uid=? ORDER BY at DESC,id DESC',
      uid,
    ).map((q) => ({ ...q, escalated: !!q.escalated })),
    teams,
    pool,
    pending,
    user: u ? { ...u, tags: JSON.parse(u.tags) } : null,
    saved: all('SELECT eid FROM saved WHERE uid=?', uid).map((s) => s.eid),
    demo,
  }
}
function mutate(u, b) {
  const uid = u.id,
    events = allEvents()
  if (['listing', 'publish', 'samples', 'override', 'reply'].includes(b.op))
    return organize(u, b)
  if (b.op === 'profile') {
    check(
      typeof b.name === 'string' &&
        b.name.trim().length > 0 &&
        b.name.length <= 42,
      'Enter a display name.',
    )
    check(
      Array.isArray(b.tags) &&
        b.tags.length <= 5 &&
        b.tags.every((tag) => events.some((e) => e.type === tag)),
    )
    run(
      'UPDATE users SET name=?, tags=? WHERE id=?',
      b.name.trim(),
      JSON.stringify([...new Set(b.tags)]),
      uid,
    )
    return
  }
  const e = events.find((e) => e.id === b.eid)
  check(e, 'Competition not found.')
  const eid = e.id,
    t = own(uid, eid),
    now = Date.now()
  if (b.op === 'save') {
    run(
      b.on
        ? 'INSERT OR IGNORE INTO saved VALUES(?,?)'
        : 'DELETE FROM saved WHERE uid=? AND eid=?',
      uid,
      eid,
    )
    return
  }
  check(!e.external, 'Applications are handled by the organizer.')
  if (b.op === 'discover') return recruitingService.discover(uid, e, t, b)
  if (b.op === 'submit') {
    check(
      t?.owner === uid && t.registered,
      'Only a registered captain can submit.',
    )
    check(now < e.round, 'The submission period has ended.')
    if (e.org)
      check(
        typeof b.pitch === 'string' &&
          b.pitch.trim().length >= 20 &&
          b.pitch.length <= 2000,
        'Add a pitch of 20 to 2000 characters.',
      )
    check(
      typeof b.link === 'string' &&
        b.link.length < 1000 &&
        URL.canParse(b.link) &&
        new URL(b.link).protocol === 'https:',
      'Enter a valid HTTPS link.',
    )
    run(
      'UPDATE teams SET entry=?,submitted=?,pitch=? WHERE id=?',
      b.link,
      now,
      e.org ? b.pitch.trim() : null,
      t.id,
    )
    if (e.org) run('DELETE FROM reviews WHERE tid=?', t.id)
    return
  }
  if (b.op === 'cancel') {
    run('DELETE FROM requests WHERE uid=? AND tid=?', uid, b.tid)
    return
  }
  check(
    now < e.closes,
    'Registration closed. Your existing registration is unchanged.',
  )
  const clear = (id) =>
    run(
      'DELETE FROM requests WHERE uid=? AND tid IN (SELECT id FROM teams WHERE eid=?)',
      id,
      eid,
    )
  const add = (id, team) => {
    check(
      team && team.eid === eid && !team.registered,
      'This invitation is invalid or registration is complete.',
    )
    check(!own(id, eid), 'Already on a team for this competition.')
    check(roster(team.id).length < e.max, 'This team is full.')
    run('INSERT INTO roster VALUES(?,?,?)', id, eid, team.id)
    clear(id)
    recruitingService.hide(id, eid)
    if (roster(team.id).length === e.max) {
      run('DELETE FROM requests WHERE tid=?', team.id)
      recruitingService.clear(team.id)
    }
  }
  if (b.op === 'acceptInvite' || b.op === 'declineInvite')
    return recruitingService.respond(uid, b, add)
  if (b.op === 'create' || b.op === 'solo') {
    const solo = b.op === 'solo',
      name = solo ? u.name : String(b.name || '').trim()
    check(!t, 'You already have an entry.')
    check(solo ? e.min === 1 : e.max > 1, 'This entry type is unavailable.')
    check(name && name.length <= 48, 'Enter a team name.')
    const id = run(
      'INSERT INTO teams(eid,name,owner,code,public,preferences) VALUES(?,?,?,?,?,?)',
      eid,
      name,
      uid,
      randomBytes(6).toString('hex').toUpperCase(),
      +(!solo && !!b.public),
      !solo && b.public ? checkedPreferences(b.preferences) : null,
    ).lastInsertRowid
    add(uid, { id, eid })
    if (solo) run('UPDATE teams SET solo=1,registered=? WHERE id=?', now, id)
    return
  }
  if (b.op === 'join') {
    add(
      uid,
      get(
        'SELECT * FROM teams WHERE code=?',
        String(b.code).trim().toUpperCase(),
      ),
    )
    return
  }
  if (b.op === 'simulateApproval') {
    const team = get(
      'SELECT t.* FROM requests r JOIN teams t ON t.id=r.tid WHERE r.uid=? AND r.tid=? AND t.eid=? AND t.public=1',
      uid, b.tid, eid,
    )
    check(simulateTeams && team && demoByKey.has(team.fixture), 'Only a pending demo request can be simulated.', 403)
    // Give each tester a private copy so strangers never share a simulated roster.
    const fixture = demoByKey.get(team.fixture)
    const id = createDemoTeam(fixture, false)
    add(uid, { id, eid: fixture.eid })
    return
  }
  if (b.op === 'request') {
    const team = get(
      'SELECT * FROM teams WHERE id=? AND eid=? AND public=1 AND registered IS NULL',
      b.tid,
      eid,
    )
    check(
      !t && team && (!team.fixture || simulateTeams) && roster(team.id).length < e.max,
      'This team is no longer available.',
    )
    check(!recruitingService.incoming(uid, eid, team.id), 'You already have an invitation to this team. Check My teams.')
    run('INSERT OR IGNORE INTO requests(uid,tid,preferences) VALUES(?,?,?)', uid, team.id, checkedPreferences(b.preferences))
    return
  }
  check(t && !t.registered, 'No editable team for this event.')
  if (b.op === 'leave') {
    if (t.sample && !t.public) {
      const members = roster(t.id)
      run('DELETE FROM teams WHERE id=?', t.id)
      for (const member of members)
        run('DELETE FROM users WHERE id=? AND email IS NULL AND phone IS NULL', member.id)
      return
    }
    if (t.owner === uid) {
      check(
        roster(t.id).length === 1,
        'Members must leave before you can delete the team.',
      )
      run('DELETE FROM teams WHERE id=?', t.id)
    } else run('DELETE FROM roster WHERE uid=? AND eid=?', uid, eid)
    return
  }
  check(t.owner === uid, 'Only the captain can do that.', 403)
  if (['invite', 'cancelInvite', 'simulateInvite', 'removeDemoMember'].includes(b.op))
    return recruitingService.manage(t, e, b, add)
  if (b.op === 'accept' || b.op === 'decline') {
    check(
      get('SELECT * FROM requests WHERE tid=? AND uid=?', t.id, b.uid),
      'Request no longer active.',
    )
    if (b.op === 'accept') add(b.uid, t)
    else run('DELETE FROM requests WHERE tid=? AND uid=?', t.id, b.uid)
    return
  }
  check(b.op === 'register')
  const people = roster(t.id)
  check(
    people.length >= e.min && people.length <= e.max,
    'Check the team size before registering.',
  )
  check(
    JSON.stringify(people.map((m) => m.id)) === JSON.stringify(b.roster),
    'Team changed. Refresh and review the roster.',
  )
  run('UPDATE teams SET registered=? WHERE id=?', now, t.id)
  run('DELETE FROM requests WHERE tid=?', t.id)
  recruitingService.clear(t.id)
}
function transaction(write) {
  db.exec('BEGIN IMMEDIATE')
  try {
    write()
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

const rubric = (d) =>
  JSON.stringify(d.judging.map((j) => [j.criterion, j.weight]).sort())

function officialRules(value) {
  check(typeof value === 'string' && value.length <= 20000,
    'Enter up to 20,000 characters of official rules.')
  return value.trim()
}

function saveDraft(l, d, retained) {
  const previous = JSON.parse(l.draft)
  // A normal save may dismiss verified conflicts, never introduce or rewrite them.
  if (!d.conflicts) {
    const keep = Array.isArray(retained) && new Set(retained.map((c) => JSON.stringify(c)))
    d.conflicts = d.rules === previous.rules
      ? (previous.conflicts || []).filter((c) =>
          (!keep || keep.has(JSON.stringify(c))) &&
          JSON.stringify(d[c.field]) === JSON.stringify(previous[c.field]))
      : []
  }
  if (l.published) {
    const [issue] = ai.structuralChecks(d)
    check(!issue, 'A published listing must stay valid. ' + issue?.message)
    if (rubric(previous) !== rubric(d)) {
      run('DELETE FROM reviews WHERE tid IN (SELECT id FROM teams WHERE eid=?)', 'L' + l.id)
      run('UPDATE listings SET screened=NULL WHERE id=?', l.id)
    }
  }
  run('UPDATE listings SET draft=?,updated=? WHERE id=?', JSON.stringify(d), Date.now(), l.id)
}

// Organizer operations that only touch the database (run inside the mutate transaction).
function organize(u, b) {
  const l = mine(u.id, b.lid),
    eid = 'L' + l.id,
    now = Date.now()
  if (b.op === 'listing') {
    const d = ai.normalize(b.draft, kinds)
    d.rules = b.draft?.rules === undefined
      ? JSON.parse(l.draft).rules || ''
      : officialRules(b.draft.rules)
    return saveDraft(l, d, b.draft?.conflicts)
  }
  if (b.op === 'publish') {
    check(!l.published, 'This listing is already published.')
    const c = ai.checks(JSON.parse(l.draft))
    check(!c.length, 'Fix before publishing: ' + c[0]?.message)
    run('UPDATE listings SET published=?,updated=? WHERE id=?', now, now, l.id)
    return
  }
  check(l.published, 'Publish the listing first.')
  if (b.op === 'samples') {
    check(
      !get('SELECT 1 FROM teams WHERE eid=? AND sample=1', eid),
      'Sample submissions were already added.',
    )
    const d = JSON.parse(l.draft)
    const extraNames = ['Anh', 'Binh', 'Chau', 'Dung', 'Hanh', 'Khoa', 'Lan', 'Tuan']
    ai.SAMPLES.forEach(([team, ...rest], i) => {
      const pitch = rest.pop(),
        people = rest.slice(0, d.max)
      while (people.length < d.min)
        people.push(extraNames[people.length - 2] + ' ' + people[0].split(' ').at(-1))
      const ids = people.map((name, j) => {
        const email = `sample${l.id}-${i}-${j}@example.test`
        run('INSERT OR IGNORE INTO users(email,name) VALUES(?,?)', email, name)
        return get('SELECT id FROM users WHERE email=?', email).id
      })
      const tid = run(
        'INSERT INTO teams(eid,name,owner,code,public,registered,entry,submitted,pitch,sample,solo) VALUES(?,?,?,?,0,?,?,?,?,1,?)',
        eid,
        team,
        ids[0],
        randomBytes(6).toString('hex').toUpperCase(),
        now,
        'https://example.test/' + team.toLowerCase().replace(/\W+/g, '-'),
        now + i,
        pitch,
        +(ids.length === 1),
      ).lastInsertRowid
      for (const id of ids) run('INSERT INTO roster VALUES(?,?,?)', id, eid, tid)
    })
    return
  }
  if (b.op === 'override') {
    check(
      get(
        'SELECT 1 FROM teams WHERE id=? AND eid=? AND submitted IS NOT NULL',
        b.tid,
        eid,
      ),
      'Entry not found.',
    )
    check(
      b.total === null ||
        (Number.isInteger(b.total) && b.total >= 0 && b.total <= 100),
      'Enter a score from 0 to 100.',
    )
    run(
      'INSERT INTO reviews(tid,override) VALUES(?,?) ON CONFLICT(tid) DO UPDATE SET override=excluded.override',
      b.tid,
      b.total,
    )
    return
  }
  check(b.op === 'reply')
  const q = get('SELECT * FROM questions WHERE id=? AND eid=?', b.qid, eid)
  check(q, 'Question not found.')
  const a = typeof b.a === 'string' ? b.a.trim() : ''
  check(a && a.length <= 800, 'Enter an answer of up to 800 characters.')
  run("UPDATE questions SET a=?,by='organizer',source_field=NULL,quote=NULL WHERE id=?", a, q.id)
  if (b.faq) {
    const d = JSON.parse(l.draft)
    if (d.conflicts) d.conflicts = d.conflicts.filter((c) => c.field !== 'faq')
    const existing = d.faq.find((f) => f.qid === q.id)
    if (existing) existing.a = a
    else d.faq = [...d.faq, { qid: q.id, q: q.q.slice(0, 240), a }].slice(-20)
    run(
      'UPDATE listings SET draft=?,updated=? WHERE id=?',
      JSON.stringify(d),
      now,
      l.id,
    )
  }
}
// AI operations: the model call runs outside any transaction, then results are written.
async function assist(u, b) {
  const now = Date.now(),
    str = (v, lo, hi, msg) => {
      const s = typeof v === 'string' ? v.trim() : ''
      check(s.length >= lo && s.length <= hi, msg)
      return s
    }
  if (b.op === 'draft') {
    const brief = str(
      b.brief,
      40,
      20000,
      'Paste a brief of 40 to 20,000 characters.',
    )
    const d = await ai.draft(brief, kinds, now, liveOrganizer)
    run(
      'INSERT INTO listings(owner,brief,draft,updated) VALUES(?,?,?,?)',
      u.id,
      brief,
      JSON.stringify(d),
      Date.now(),
    )
    return
  }
  if (b.op === 'revise' || b.op === 'reconcile') {
    const l = mine(u.id, b.lid),
      current = JSON.parse(l.draft)
    let d
    if (b.op === 'reconcile') {
      const rules = officialRules(b.rules)
      check(rules, 'Paste the official rules to compare.')
      d = { ...current, rules, conflicts: await ai.reconcile(current, rules, liveOrganizer) }
    } else {
      const note = str(b.note, 1, 1000, 'Write an instruction of up to 1,000 characters.')
      d = await ai.revise(current, note, l.brief, kinds, now, liveOrganizer)
    }
    transaction(() => {
      const fresh = mine(u.id, b.lid)
      check(
        fresh.updated === l.updated && fresh.draft === l.draft,
        'The listing changed while AI was working. Try again.',
        409,
      )
      saveDraft(fresh, d)
    })
    return
  }
  if (b.op === 'ask') {
    const e = allEvents().find((e) => e.id === b.eid && e.org)
    check(e, 'Competition not found.')
    const q = str(b.q, 3, 600, 'Write a question of up to 600 characters.')
    rate('ask' + u.id, 20, 3600000)
    const lid = +e.id.slice(1)
    const { draft } = get('SELECT draft FROM listings WHERE id=?', lid)
    const r = await ai.ask(JSON.parse(draft), q, liveOrganizer)
    const found = r.found && get('SELECT draft FROM listings WHERE id=?', lid).draft === draft
    run(
      'INSERT INTO questions(eid,uid,q,a,by,source_field,quote,escalated,at) VALUES(?,?,?,?,?,?,?,?,?)',
      e.id,
      u.id,
      q,
      found ? r.answer : null,
      found ? 'ai' : null,
      found ? r.source_field : null,
      found ? r.quote : null,
      +!found,
      Date.now(),
    )
    return
  }
  check(b.op === 'screen')
  const l = mine(u.id, b.lid)
  check(l.published, 'Publish the listing first.')
  const list = entries('L' + l.id).map((t) => ({
    tid: t.id,
    team: t.name,
    link: t.entry,
    pitch: t.pitch,
    submitted: t.submitted,
  }))
  check(list.length, 'There are no submissions to screen yet.')
  const draft = JSON.parse(l.draft)
  const reviews = await ai.screen(draft, list, liveOrganizer)
  transaction(() => {
    check(
      rubric(JSON.parse(mine(u.id, l.id).draft)) === rubric(draft),
      'Judging criteria changed while AI was working. Try again.',
      409,
    )
    const originals = new Map(list.map((t) => [t.tid, t]))
    let saved = 0
    for (const r of reviews) {
      const t = originals.get(r.tid)
      saved += run(
        `INSERT INTO reviews(tid,json)
         SELECT id,? FROM teams WHERE id=? AND pitch IS ? AND submitted=? AND entry=?
         ON CONFLICT(tid) DO UPDATE SET json=excluded.json`,
        JSON.stringify({ scores: r.scores, summary: r.summary, flags: r.flags }),
        t.tid, t.pitch, t.submitted, t.link,
      ).changes
    }
    if (saved) run('UPDATE listings SET screened=? WHERE id=?', Date.now(), l.id)
  })
}
async function api(req, res) {
  const token = hash(
    req.headers.cookie?.match(/(?:^|; )hustly=([a-f0-9]{64})/)?.[1] || '',
  )
  const user = () =>
    get(
      'SELECT u.* FROM users u JOIN sessions s ON s.uid=u.id WHERE s.id=? AND s.expires>?',
      token,
      Date.now(),
    )
  if (req.method === 'GET') return snapshot(user())
  check(
    req.method === 'POST' &&
      req.headers.origin === base &&
      req.headers['content-type'] === 'application/json',
    'Invalid origin or format.',
    403,
  )
  let body = ''
  req.setEncoding('utf8')
  for await (const chunk of req) {
    body += chunk
    check(body.length < 131072, 'Request too large.', 413)
  }
  let b
  try {
    b = JSON.parse(body)
  } catch {
    check(false)
  }
  check(b && typeof b.op === 'string')
  const cookie = (id, age) =>
    res.setHeader(
      'Set-Cookie',
      'hustly=' +
        id +
        '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' +
        age +
        (secure ? '; Secure' : ''),
    )
  if (b.op === 'logout') {
    run('DELETE FROM sessions WHERE id=?', token)
    cookie('', 0)
    return snapshot(null)
  }
  // The trusted proxy appends the client address after any client-supplied values.
  const ip =
    (env.TRUST_PROXY === '1' &&
      String(req.headers['x-forwarded-for'] || '').split(',').at(-1).trim()) ||
    req.socket.remoteAddress
  if (b.op === 'chat') {
    const u = user()
    rate(u ? 'chat:user:' + u.id : 'chat:ip:' + ip, u ? 30 : 20, 3600000)
    const controller = new AbortController()
    // A complete request body can close normally while the response is pending.
    const disconnect = () => {
      if (!req.complete || res.destroyed) controller.abort()
    }
    req.once('close', disconnect)
    res.once('close', disconnect)
    try {
      disconnect()
      controller.signal.throwIfAborted()
      return await chat(b, allEvents(), !!u, controller.signal, liveChat)
    } finally {
      req.off('close', disconnect)
      res.off('close', disconnect)
    }
  }
  if (b.op === 'otp' || b.op === 'verify') {
    const { column, identifier } = signInIdentifier(b)
    const now = Date.now()
    if (b.op === 'otp') {
      rate('ip' + ip, 40, 900000)
      const previous = codes.get(identifier)
      check(
        !previous || previous.sent + 30000 <= now,
        'Wait 30 seconds before requesting another code.',
        429,
      )
      rate('otp' + identifier, 6, 3600000)
      const otp = String(randomInt(0, 1000000)).padStart(6, '0'),
        id = random()
      codes.set(identifier, {
        id,
        hash: digest(identifier, id, otp),
        sent: now,
        until: now + 600000,
        left: 5,
      })
      if (smtp)
        try {
          await mail.sendMail({
            from: env.MAIL_FROM,
            to: identifier,
            subject: 'Your Hustly verification code',
            text:
              'Enter ' +
              otp +
              ' in Hustly within 10 minutes. Never share this code. If you did not request it, ignore this email.',
          })
        } catch {
          if (codes.get(identifier)?.id === id) codes.delete(identifier)
          check(
            false,
            'Email could not be sent. Check the mail service and retry.',
            503,
          )
        }
      return { id, preview: demo ? otp : undefined }
    }
    const c = codes.get(identifier)
    check(
      c && c.id === b.id && c.until > now && c.left > 0,
      'Code expired or replaced. Request a new one.',
    )
    c.left--
    check(
      timingSafeEqual(c.hash, digest(identifier, b.id, String(b.code))),
      'Incorrect code. ' + c.left + ' attempts left.',
    )
    codes.delete(identifier)
    run(
      `INSERT OR IGNORE INTO users(${column},name) VALUES(?,?)`,
      identifier,
      'Member ' + randomBytes(2).toString('hex'),
    )
    const u = get(`SELECT * FROM users WHERE ${column}=?`, identifier),
      id = random()
    run('DELETE FROM sessions WHERE id=?', token)
    run('INSERT INTO sessions VALUES(?,?,?)', hash(id), u.id, now + 604800000)
    cookie(id, 604800)
    return snapshot(u)
  }
  const u = user()
  check(u, 'Please sign in to continue.', 401)
  if (['draft', 'revise', 'reconcile', 'ask', 'screen'].includes(b.op)) {
    rate('ai' + u.id, 60, 3600000)
    rate('ai:ip:' + ip, 30, 3600000)
    await assist(u, b)
    return snapshot(user())
  }
  transaction(() => mutate(u, b))
  return snapshot(user())
}
// SEED_DEMO=1: on an empty database, add one published organizer listing with sample
// submissions so a judge can sign in as organizer@example.test and try screening at once.
if (env.SEED_DEMO === '1' && !get('SELECT 1 FROM listings')) {
  const at = (days) => ai.today(Date.now() + days * 86400000)
  run(
    "INSERT OR IGNORE INTO users(email,name) VALUES('organizer@example.test','Demo Organizer')",
  )
  const org = get("SELECT * FROM users WHERE email='organizer@example.test'")
  const d = ai.normalize(
    {
      title: 'Student Startup Sprint 2027',
      host: 'Demo Innovation Club (fictional)',
      type: 'Pitch / Startup',
      location: 'Online',
      min: 2,
      max: 3,
      prize: 20000000,
      registration_deadline: at(10),
      submission_deadline: at(20),
      summary:
        'Build a product that makes student life in Vietnam easier. Submit a working prototype link and a short pitch. Fictional demo listing.',
      eligibility: ['University students in Vietnam', 'Teams of 2-3 people'],
      timeline: [
        { label: 'Registration closes', date: at(10), detail: '' },
        { label: 'Final submission', date: at(20), detail: 'Prototype link and pitch' },
      ],
      judging: [
        { criterion: 'Problem & evidence', weight: 30, description: 'A real problem backed by interviews or data.' },
        { criterion: 'Working prototype', weight: 30, description: 'A demo that runs the main flow.' },
        { criterion: 'Feasibility', weight: 20, description: 'Realistic cost, data and timeline.' },
        { criterion: 'Clarity', weight: 20, description: 'Clear, specific pitch.' },
      ],
      faq: [
        { q: 'Can first-year students join?', a: 'Yes. Any university student in Vietnam can join.' },
        { q: 'Do we need to write code?', a: 'No. No-code prototypes are accepted if the main flow is clickable.' },
      ],
      issues: [],
    },
    kinds,
  )
  const lid = run(
    'INSERT INTO listings(owner,brief,draft,published,updated) VALUES(?,?,?,?,?)',
    org.id,
    'Seeded demo listing.',
    JSON.stringify(d),
    Date.now(),
    Date.now(),
  ).lastInsertRowid
  organize(org, { op: 'samples', lid })
  // The demo video overrides Pixel Pho's screening score to 40.
  const pixel = get("SELECT id FROM teams WHERE eid=? AND name='Pixel Pho' AND sample=1", 'L' + lid)
  if (pixel) run('INSERT OR IGNORE INTO reviews(tid,override) VALUES(?,40)', pixel.id)
}
// SEED_DEMO=1: the free host loses its disk on every restart, so rebuild the competition
// shown in the demo video ("Green Campus Pitch 2027") each time the server starts.
if (env.SEED_DEMO === '1' && env.SEED_VIDEO !== '0' &&
  !get("SELECT 1 FROM listings l JOIN users u ON u.id=l.owner WHERE u.email='btc.greencampus5@example.test'")) transaction(() => {
  const now = Date.now()
  run("INSERT OR IGNORE INTO users(email,name) VALUES('btc.greencampus5@example.test','CLB Khởi nghiệp Xanh')")
  run("INSERT OR IGNORE INTO users(email,name) VALUES('minhanh.sv@example.test','Minh Anh')")
  const org = get("SELECT id FROM users WHERE email='btc.greencampus5@example.test'").id
  const student = get("SELECT id FROM users WHERE email='minhanh.sv@example.test'").id
  const rules = 'Điều 2. Đội thi gồm từ 1 đến 3 thành viên là sinh viên đang học tại Hà Nội. Điều 3. Hạn đăng ký: 23:59 ngày 10/01/2027. Điều 4. Hạn nộp bài pitch: 23:59 ngày 15/02/2027. Điều 5. Chung kết diễn ra ngày 01/03/2027 tại Hà Nội.'
  const d = ai.normalize(
    {
      title: 'Green Campus Pitch 2027',
      host: 'CLB Khởi nghiệp Xanh',
      type: 'Pitch / Startup',
      location: 'Hà Nội',
      min: 1,
      max: 3,
      prize: 5000000,
      currency: 'VND',
      registration_deadline: '2027-01-10',
      submission_deadline: '2027-02-15',
      rules,
      summary:
        'Cuộc thi pitch ý tưởng khởi nghiệp xanh dành cho sinh viên các trường đại học tại Hà Nội. Thi theo đội từ 1 đến 3 người, nộp bài pitch trước 23:59 ngày 15/02/2027, chung kết ngày 01/03/2027 tại Hà Nội. Giải nhất 5.000.000 đồng.',
      eligibility: ['Sinh viên đang học tại các trường đại học ở Hà Nội', 'Đội từ 1 đến 3 thành viên'],
      timeline: [
        { label: 'Hạn đăng ký', date: '2027-01-10', detail: '23:59' },
        { label: 'Hạn nộp bài pitch', date: '2027-02-15', detail: '23:59' },
        { label: 'Chung kết', date: '2027-03-01', detail: 'Tại Hà Nội' },
      ],
      judging: [
        { criterion: 'Tính khả thi', weight: 40, description: 'Ý tưởng có thể triển khai với nguồn lực thực tế.' },
        { criterion: 'Tác động môi trường', weight: 30, description: 'Mức độ cải thiện môi trường của giải pháp.' },
        { criterion: 'Trình bày', weight: 30, description: 'Bài pitch rõ ràng, thuyết phục.' },
      ],
      faq: [],
      issues: [],
    },
    kinds,
  )
  const lid = run(
    'INSERT INTO listings(owner,brief,draft,published,updated) VALUES(?,?,?,?,?)',
    org, 'Seeded from the demo video.', JSON.stringify({ ...d, rules, conflicts: [] }), now, now,
  ).lastInsertRowid
  const eid = 'L' + lid
  run(
    "INSERT INTO questions(eid,uid,q,a,by,source_field,quote,escalated,at) VALUES(?,?,?,?,'ai','rules',?,0,?)",
    eid, student, 'Đội tối đa mấy người?', 'Tối đa 3 người.',
    'Điều 2. Đội thi gồm từ 1 đến 3 thành viên là sinh viên đang học tại Hà Nội.', now - 120000,
  )
  const q = 'Có được dùng AI để làm slide pitch không?',
    a = 'Được, nhưng hãy ghi rõ công cụ đã dùng trong phần thuyết trình.'
  const qid = run(
    "INSERT INTO questions(eid,uid,q,a,by,escalated,at) VALUES(?,?,?,?,'organizer',1,?)",
    eid, student, q, a, now - 60000,
  ).lastInsertRowid
  run('UPDATE listings SET draft=? WHERE id=?',
    JSON.stringify({ ...d, rules, conflicts: [], faq: [{ qid: Number(qid), q, a }] }), lid)
})
// Fictional captains have no phone or email and cannot sign in. Seeding is idempotent.
function createDemoTeam(team, listed) {
  const ids = team.people.map(p => run('INSERT INTO users(name) VALUES(?)', p.name).lastInsertRowid)
  const tid = run(
    'INSERT INTO teams(eid,name,owner,code,public,fixture,sample) VALUES(?,?,?,?,?,?,1)',
    team.eid, team.name, ids[0], randomBytes(6).toString('hex').toUpperCase(),
    +listed, listed ? team.key : null,
  ).lastInsertRowid
  for (const id of ids) run('INSERT INTO roster VALUES(?,?,?)', id, team.eid, tid)
  return tid
}
if (simulateTeams) transaction(() => {
  for (const team of demoTeams)
    if (!get('SELECT 1 FROM teams WHERE fixture=?', team.key)) createDemoTeam(team, true)
})
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
}
http
  .createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    )
    try {
      check(req.headers.host === new URL(base).host, 'Open ' + base, 403)
      const path = req.url.split('?')[0]
      if (path === '/api') {
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(await api(req, res)))
      } else {
        const file = path === '/' ? 'index.html' : path.slice(1)
        check(
          /^[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(file) &&
            types[extname(file)] &&
            existsSync(resolve('public', file)),
          'Page not found.',
          404,
        )
        res.setHeader('Content-Type', types[extname(file)])
        res.end(readFileSync(resolve('public', file)))
      }
    } catch (e) {
      res.statusCode = e.status || 500
      res.end(
        JSON.stringify({
          error: e.status ? e.message : 'Operation failed. Please try again.',
        }),
      )
    }
  })
  .listen(port, env.HOST || '127.0.0.1', () =>
    console.log(
      'Hustly ' + base + (demo ? ' • local OTP preview' : ' • SMTP mode'),
    ),
  )
