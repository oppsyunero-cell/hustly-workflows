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
const env = process.env,
  port = Number(env.PORT || 4173)
const base = env.APP_ORIGIN || 'http://127.0.0.1:' + port
const secure = base.startsWith('https://')
const smtp = Boolean(env.SMTP_HOST),
  demo = !smtp
if (
  demo &&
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
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,name TEXT,tags TEXT DEFAULT '[]');
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,uid INTEGER REFERENCES users,expires INTEGER);
CREATE TABLE IF NOT EXISTS saved(uid INTEGER REFERENCES users,eid TEXT,PRIMARY KEY(uid,eid));
CREATE TABLE IF NOT EXISTS teams(id INTEGER PRIMARY KEY,eid TEXT,name TEXT,owner INTEGER REFERENCES users,code TEXT UNIQUE,public INTEGER,registered INTEGER,entry TEXT,submitted INTEGER, UNIQUE(eid,id));
CREATE TABLE IF NOT EXISTS roster(uid INTEGER REFERENCES users,eid TEXT,tid INTEGER,PRIMARY KEY(uid,eid),FOREIGN KEY(eid,tid) REFERENCES teams(eid,id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS requests(uid INTEGER REFERENCES users,tid INTEGER REFERENCES teams ON DELETE CASCADE,PRIMARY KEY(uid,tid));
`)
const run = (s, ...p) => db.prepare(s).run(...p),
  get = (s, ...p) => db.prepare(s).get(...p),
  all = (s, ...p) => db.prepare(s).all(...p)
if (!get('SELECT * FROM config'))
  run('INSERT INTO config VALUES(?)', Date.now())
if (!get("SELECT name FROM pragma_table_info('teams') WHERE name='solo'"))
  db.exec('ALTER TABLE teams ADD COLUMN solo INTEGER DEFAULT 0')
const events = catalog(get('SELECT * FROM config').epoch)
const hash = (v) => createHash('sha256').update(v).digest('hex')
const random = () => randomBytes(32).toString('hex')
const key = random(),
  digest = (email, id, otp) =>
    createHmac('sha256', key)
      .update(JSON.stringify([email, id, otp]))
      .digest()
const codes = new Map(),
  limits = new Map()
function check(v, error = 'Invalid request.', status = 400) {
  if (!v) throw Object.assign(Error(error), { status })
}
function rate(k, n, ms) {
  const now = Date.now(),
    times = (limits.get(k) || []).filter((t) => t > now - ms)
  check(times.length < n, 'Too many attempts. Please wait and try again.', 429)
  limits.set(k, [...times, now])
}
setInterval(() => {
  for (const [k, c] of codes) if (c.until < Date.now()) codes.delete(k)
  for (const [k, t] of limits)
    if (t.at(-1) < Date.now() - 3600000) limits.delete(k)
  run('DELETE FROM sessions WHERE expires<?', Date.now())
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
function snapshot(u) {
  const uid = u?.id || 0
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
            'SELECT u.name,u.id FROM requests r JOIN users u ON r.uid=u.id WHERE r.tid=?',
            t.id,
          )
        : [],
  }))
  const pool = all(
    'SELECT t.id,t.name,t.eid,count(*) as size FROM teams t JOIN roster r ON t.id=r.tid WHERE t.public=1 AND t.registered IS NULL GROUP BY t.id',
  )
  const pending = all(
    'SELECT t.id,t.eid,t.name FROM requests r JOIN teams t ON r.tid=t.id WHERE r.uid=?',
    uid,
  )
  return {
    events,
    teams,
    pool,
    pending,
    user: u ? { ...u, tags: JSON.parse(u.tags) } : null,
    saved: all('SELECT eid FROM saved WHERE uid=?', uid).map((s) => s.eid),
    demo,
  }
}
function mutate(u, b) {
  const uid = u.id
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
  if (b.op === 'submit') {
    check(
      t?.owner === uid && t.registered,
      'Only a registered captain can submit.',
    )
    check(now < e.round, 'The submission period has ended.')
    check(
      typeof b.link === 'string' &&
        b.link.length < 1000 &&
        URL.canParse(b.link) &&
        new URL(b.link).protocol === 'https:',
      'Enter a valid HTTPS link.',
    )
    run('UPDATE teams SET entry=?,submitted=? WHERE id=?', b.link, now, t.id)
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
    if (roster(team.id).length === e.max)
      run('DELETE FROM requests WHERE tid=?', team.id)
  }
  if (b.op === 'create' || b.op === 'solo') {
    const solo = b.op === 'solo',
      name = solo ? u.name : String(b.name || '').trim()
    check(!t, 'You already have an entry.')
    check(solo ? e.min === 1 : e.max > 1, 'This entry type is unavailable.')
    check(name && name.length <= 48, 'Enter a team name.')
    const id = run(
      'INSERT INTO teams(eid,name,owner,code,public) VALUES(?,?,?,?,?)',
      eid,
      name,
      uid,
      randomBytes(6).toString('hex').toUpperCase(),
      +(!solo && !!b.public),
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
  if (b.op === 'request') {
    const team = get(
      'SELECT * FROM teams WHERE id=? AND eid=? AND public=1 AND registered IS NULL',
      b.tid,
      eid,
    )
    check(
      !t && team && roster(team.id).length < e.max,
      'This team is no longer available.',
    )
    run('INSERT OR IGNORE INTO requests VALUES(?,?)', uid, team.id)
    return
  }
  check(t && !t.registered, 'No editable team for this event.')
  if (b.op === 'leave') {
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
  for await (const chunk of req) {
    body += chunk
    check(body.length < 8192)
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
  if (b.op === 'otp' || b.op === 'verify') {
    const email = String(b.email || '')
      .trim()
      .toLowerCase()
    check(
      email.length <= 254 &&
        /^[a-z0-9_+.'%-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email),
      'Enter a valid email.',
    )
    const now = Date.now()
    if (b.op === 'otp') {
      rate('ip' + req.socket.remoteAddress, 40, 900000)
      const previous = codes.get(email)
      check(
        !previous || previous.sent + 30000 <= now,
        'Wait 30 seconds before requesting another code.',
        429,
      )
      rate('mail' + email, 6, 3600000)
      const otp = String(randomInt(0, 1000000)).padStart(6, '0'),
        id = random()
      codes.set(email, {
        id,
        hash: digest(email, id, otp),
        sent: now,
        until: now + 600000,
        left: 5,
      })
      if (smtp)
        try {
          await mail.sendMail({
            from: env.MAIL_FROM,
            to: email,
            subject: 'Your Hustly verification code',
            text:
              'Enter ' +
              otp +
              ' in Hustly within 10 minutes. Never share this code. If you did not request it, ignore this email.',
          })
        } catch {
          if (codes.get(email)?.id === id) codes.delete(email)
          check(
            false,
            'Email could not be sent. Check the mail service and retry.',
            503,
          )
        }
      return { id, preview: demo ? otp : undefined }
    }
    const c = codes.get(email)
    check(
      c && c.id === b.id && c.until > now && c.left > 0,
      'Code expired or replaced. Request a new one.',
    )
    c.left--
    check(
      timingSafeEqual(c.hash, digest(email, b.id, String(b.code))),
      'Incorrect code. ' + c.left + ' attempts left.',
    )
    codes.delete(email)
    run(
      'INSERT OR IGNORE INTO users(email,name) VALUES(?,?)',
      email,
      'Member ' + randomBytes(2).toString('hex'),
    )
    const u = get('SELECT * FROM users WHERE email=?', email),
      id = random()
    run('DELETE FROM sessions WHERE id=?', token)
    run('INSERT INTO sessions VALUES(?,?,?)', hash(id), u.id, now + 604800000)
    cookie(id, 604800)
    return snapshot(u)
  }
  const u = user()
  check(u, 'Please sign in to continue.', 401)
  db.exec('BEGIN IMMEDIATE')
  try {
    mutate(u, b)
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
  return snapshot(user())
}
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
  .listen(port, '127.0.0.1', () =>
    console.log(
      'Hustly ' + base + (demo ? ' • local OTP preview' : ' • SMTP mode'),
    ),
  )
