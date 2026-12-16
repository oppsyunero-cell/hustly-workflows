import { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import * as D from '@radix-ui/react-dialog'
import * as A from '@radix-ui/react-alert-dialog'
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import {
  Compass,
  CalendarDays,
  UsersRound,
  Bookmark,
  ArrowRight,
  ArrowUpRight,
  Globe,
  MapPin,
  Trophy,
  Clock3,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
  SlidersHorizontal,
  LayoutGrid,
  CodeXml,
  BriefcaseBusiness,
  Rocket,
  Palette,
  FlaskConical,
  X,
  ArrowDownWideNarrow,
  Mail,
  KeyRound,
  Copy,
  LogOut,
  Star,
  CheckCircle2,
  ArrowLeft,
  ExternalLink,
  RefreshCw,
  Sparkles,
} from 'lucide-react'

const cn = (...x) => twMerge(clsx(x))
const categories = {
  All: LayoutGrid,
  Hackathon: CodeXml,
  'Case competition': BriefcaseBusiness,
  'Pitch / Startup': Rocket,
  Design: Palette,
  Research: FlaskConical,
}
const nav = {
  Explore: Compass,
  'My events': CalendarDays,
  'My teams': UsersRound,
  Saved: Bookmark,
}
const price = (e) => '$' + e.prize.toLocaleString('en-US')
const size = (e) =>
  e.max === 1
    ? 'Solo'
    : e.min === 1
      ? '1–' + e.max + ' members'
      : e.min + '–' + e.max + ' members'
const date = (t, full = false) =>
  new Date(t).toLocaleString('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(full ? { hour: 'numeric', minute: '2-digit' } : {}),
  }) + (full ? ' ICT' : '')
const art = (e) => '/' + (e.id === 'mit' ? 'launch' : e.id) + '.webp'
const open = (e) => e.closes > Date.now()
const left = (e) => Math.ceil((e.closes - Date.now()) / 86400000)
const stage = (e, t) =>
  t?.registered
    ? t.submitted
      ? 'Submitted'
      : Date.now() > e.round
        ? 'Submission closed'
        : 'Registered'
    : t
      ? open(e)
        ? 'Forming team'
        : 'Registration closed'
      : open(e)
        ? 'Open'
        : 'Closed'
const pick = (v) => (e) => v(e.target.value)
const form = (fn) => (e) => {
  e.preventDefault()
  fn(Object.fromEntries(new FormData(e.currentTarget)))
}
async function api(data) {
  const res = await fetch(
    '/api',
    data
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        }
      : {},
  )
  const value = await res.json()
  if (!res.ok) throw Error(value.error || 'Please try again.')
  return value
}
function Banner({ events, show }) {
  const [i, slide] = useState(0)
  const item = ['green', 'neural', 'horizon']
    .map((id) => events.find((e) => e.id === id))
    .filter(open)
  if (!item.length) return null
  const e = item[i % item.length]
  return (
    <section className={cn('banner', e.id)} aria-label="Featured competitions">
      <img alt="" src={art(e)} fetchPriority="high" />
      <div className="feature">
        <div className="flex items-center gap-2 font-semibold text-sm text-lime-200">
          <Star fill="currentColor" size={16} /> Featured competition
        </div>
        <h1>{e.title}</h1>
        <div className="facts">
          <span>
            <Trophy />
            {price(e)} prize pool
          </span>
          <span>
            <Globe />
            {e.location}
          </span>
          <span>
            <UsersRound />
            {size(e)}
          </span>
        </div>
        <button className="btn bright" onClick={() => show(e)}>
          View competition <ArrowRight />
        </button>
      </div>
      {item.length > 1 && (
        <div className="switcher">
          <span aria-live="polite">
            0{(i % item.length) + 1}{' '}
            <span className="opacity-70">/ 0{item.length}</span>
          </span>
          <button
            aria-label="Previous featured competition"
            onClick={() => slide((i + item.length - 1) % item.length)}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label="Next featured competition"
            onClick={() => slide((i + 1) % item.length)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </section>
  )
}
function Card({ e, onSave, show, saved, t, pending, matched, teams }) {
  const Icon = categories[e.type]
  return (
    <article className="card">
      <div className="cover">
        <img
          loading="lazy"
          alt=""
          src={art(e)}
          className={e.id === 'green' ? 'object-right' : ''}
        />
        <span className="tag">
          <Icon size={15} />
          {e.type}
        </span>
        <button
          className={cn('mark', saved && 'active')}
          onClick={() => onSave(e)}
          aria-label={(saved ? 'Unsave ' : 'Save ') + e.title}
          aria-pressed={saved}
        >
          <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="cardbody">
        <div className="flex items-center gap-2 text-xs font-semibold mb-2">
          <span className="flex items-center gap-1.5 text-emerald-700">
            <i
              className={cn(
                'size-2 rounded-full bg-emerald-500',
                !open(e) && !t && 'bg-slate-400',
              )}
            />
            {pending && !t ? 'Request pending' : stage(e, t)}
          </span>
          <span className="text-slate-300">·</span>
          <span className="text-slate-500">
            {t?.registered
              ? t.submitted
                ? 'Entry received'
                : 'Due ' + date(e.round)
              : e.external
                ? 'Organizer website'
                : open(e)
                  ? left(e) + 'd left to apply'
                  : 'Applications closed'}
          </span>
        </div>
        <h3>
          <button onClick={() => show(e)}>
            {teams ? t?.name || pending?.name : e.title}
          </button>
        </h3>
        <p className="text-sm text-slate-500 mt-1">
          {teams ? e.title : t ? t.name : e.host}
        </p>
        {matched && (
          <p className="flex items-center gap-1 text-emerald-700 text-xs mt-2">
            <Sparkles size={14} />
            Matches your interests
          </p>
        )}
        {t?.requests.length > 0 && (
          <p className="mt-2 text-emerald-700">
            {t.requests.length} join request(s)
          </p>
        )}
        <div className="details">
          {e.prize && (
            <span>
              <Trophy />
              {price(e)}
            </span>
          )}
          <span>
            <UsersRound />
            {t ? t.members.length + '/' + e.max + ' joined' : size(e)}
          </span>
          <span>
            {e.location === 'Online' ? <Globe /> : <MapPin />}
            {e.location}
          </span>
        </div>
      </div>
    </article>
  )
}
function Auth({ demo, done, back, heading }) {
  const [email, change] = useState(''),
    [otp, setOtp] = useState(null),
    [busy, wait] = useState(false),
    [err, error] = useState(''),
    [seconds, tick] = useState(0)
  useEffect(() => {
    if (seconds) {
      const id = setTimeout(() => tick(seconds - 1), 1000)
      return () => clearTimeout(id)
    }
  }, [seconds])
  async function send(code) {
    wait(true)
    error('')
    try {
      if (code) await done(await api({ op: 'verify', email, id: otp.id, code }))
      else {
        setOtp(await api({ op: 'otp', email }))
        tick(30)
      }
    } catch (e) {
      error(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <div className="symbol">{otp ? <KeyRound /> : <Mail />}</div>
      <D.Title>{otp ? 'Check your code' : heading}</D.Title>
      <p>
        {otp
          ? 'Enter the six-digit code for ' +
            email +
            '. It expires in 10 minutes.'
          : 'Use your email to sign in or create an account. No password needed.'}
      </p>
      <form key={otp?.id || 'start'} onSubmit={form(({ code }) => send(code))}>
        {!otp ? (
          <label>
            Email address
            <input
              autoFocus
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={pick(change)}
              autoComplete="email"
              required
            />
          </label>
        ) : (
          <label>
            Verification code
            <input
              autoFocus
              className="text-center text-2xl tabular-nums"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength="6"
              placeholder="000000"
              name="code"
              autoComplete="one-time-code"
              required
            />
          </label>
        )}
        {demo && (
          <div className="note">
            Local preview · No email is sent.{' '}
            {otp ? (
              <b className="block mt-1 text-lg">Test code {otp.preview}</b>
            ) : (
              'Use a fictional address such as alex@example.com.'
            )}
          </div>
        )}
        {err && (
          <div className="error" role="alert">
            {err}
          </div>
        )}
        <button className="btn" disabled={busy}>
          {busy
            ? 'Please wait…'
            : otp
              ? 'Verify and continue'
              : demo
                ? 'Get test code'
                : 'Email me a code'}
          <ArrowRight />
        </button>
        {otp && (
          <div className="flex justify-between">
            <button
              type="button"
              className="link"
              onClick={() => {
                setOtp(null)
                error('')
              }}
            >
              Change email
            </button>
            <button
              type="button"
              className="link"
              disabled={busy || !!seconds}
              onClick={() => send()}
            >
              {seconds ? 'Resend in ' + seconds + 's' : 'Resend code'}
            </button>
          </div>
        )}
      </form>
      {back && (
        <button onClick={back} className="link mt-4">
          <ArrowLeft />
          Back to competition
        </button>
      )}
    </>
  )
}
function Confirm({
  label,
  title,
  body,
  act,
  danger = false,
  disabled = false,
}) {
  return (
    <A.Root>
      <A.Trigger
        className={cn('btn w-full', danger && 'secondary text-red-700')}
        disabled={disabled}
      >
        {label}
      </A.Trigger>
      <A.Portal>
        <A.Overlay className="shade z-40" />
        <A.Content className="modal z-50">
          <A.Title>{title}</A.Title>
          <A.Description>{body}</A.Description>
          <div className="flex gap-3 mt-5">
            <A.Cancel className="btn secondary">Cancel</A.Cancel>
            <A.Action
              className={cn('btn', danger && 'bg-red-700')}
              onClick={act}
            >
              {label}
            </A.Action>
          </div>
        </A.Content>
      </A.Portal>
    </A.Root>
  )
}
function Entry({ e, t, d, go, act, err, busy, panel, save }) {
  const pending = d.pending.filter((r) => r.eid === e.id)
  const pool = d.pool.filter((v) => v.eid === e.id && v.size < e.max)
  const lead = t && t.owner === d.user.id
  const [copied, set] = useState(false)
  const Click =
    (op, more = {}) =>
    () =>
      act({ op, eid: e.id, ...more }, 'details')
  const join = (data) => Click('join', data)()
  const back = (
    <button className="link" onClick={() => go('details')}>
      <ArrowLeft /> {e.title}
    </button>
  )
  if (panel === 'create' && !t)
    return (
      <>
        {back}
        <D.Title>Create your team</D.Title>
        <p>
          {size(e)} · You’ll be the captain. You can register once your team
          meets the size requirement.
        </p>
        <form onSubmit={form((f) => Click('create', f)())}>
          <label>
            Team name
            <input
              name="name"
              placeholder="Choose a team name"
              maxLength={48}
              required
            />
          </label>
          <label className="flex gap-2 items-center">
            <input type="checkbox" name="public" />
            List this team for join requests
          </label>
          <p className="text-sm">
            Only members you approve or people with your invite code can join.
          </p>
          <button disabled={busy} className="btn">
            Create team
          </button>
        </form>
      </>
    )
  if (panel === 'join' && !t)
    return (
      <>
        {back}
        <D.Title>Join a team</D.Title>
        <p>
          Get the invite code from your captain, or request to join a listed
          team. Your display name is visible to the team.
        </p>
        <form onSubmit={form(join)}>
          <label>
            Invite code
            <input
              name="code"
              placeholder="12-character code"
              required
              maxLength={12}
            />
          </label>
          <button className="btn" disabled={busy}>
            Join with code
          </button>
        </form>
        <h3 className="mt-6">Teams looking for members</h3>
        {pool.map((v) => (
          <div className="row" key={v.id}>
            <div>
              <b>{v.name}</b>
              <p>
                {v.size} of {e.max} members
              </p>
            </div>
            {pending.some((r) => r.id === v.id) ? (
              <button className="link" onClick={Click('cancel', { tid: v.id })}>
                Cancel request
              </button>
            ) : (
              <button
                className="link"
                onClick={Click('request', { tid: v.id })}
              >
                Request to join
              </button>
            )}
          </div>
        ))}
        {!pool.length && (
          <div className="note mt-3">
            No open teams yet.{' '}
            <button className="link" onClick={() => go('create')}>
              Start a team
            </button>
          </div>
        )}
      </>
    )
  if (panel === 'submit' && t)
    return (
      <>
        {back}
        <D.Title>Submit project</D.Title>
        <p>
          {t.name} · Submission deadline {date(e.round, true)}. Team members
          will see this link.
        </p>
        <form onSubmit={form((f) => Click('submit', f)())}>
          <label>
            Project URL
            <input
              type="url"
              required
              name="link"
              defaultValue={t.entry || ''}
              placeholder="https://…"
            />
          </label>
          <button className="btn" disabled={busy}>
            Submit project link
          </button>
        </form>
      </>
    )
  return (
    <>
      <img className="modalart" src={art(e)} alt="" />
      <div className="flex items-center justify-between mb-1">
        <span className="text-emerald-700 font-semibold text-sm">
          {e.type} · {e.external ? 'External event' : 'Demo event'}
        </span>
        <button className="link" onClick={() => save(e)}>
          <Bookmark fill={d.saved.includes(e.id) ? 'currentColor' : 'none'} />
          {d.saved.includes(e.id) ? 'Saved' : 'Save'}
        </button>
      </div>
      <D.Title>{e.title}</D.Title>
      <p>{e.host}</p>
      {t?.registered && (
        <div className="note my-4">
          <b className="flex gap-2 items-center">
            <CheckCircle2 size={19} />
            Registered · #{t.id}
          </b>
          <div>
            {t.name} · {date(t.registered, true)}
          </div>
          <hr className="my-3 border-emerald-800/15" />
          <b>
            {t.submitted
              ? 'Project submitted'
              : Date.now() > e.round
                ? 'Submission period ended'
                : 'Project not yet submitted'}
          </b>
          <div>Due {date(e.round, true)}</div>
          {t.entry && (
            <a
              className="link"
              target="_blank"
              rel="noopener noreferrer"
              href={t.entry}
            >
              View project
              <ExternalLink />
            </a>
          )}
          {lead && Date.now() < e.round ? (
            <button className="btn w-full mt-3" onClick={() => go('submit')}>
              {t.submitted ? 'Update project' : 'Submit project'}
            </button>
          ) : (
            !lead && <p>Only your captain can submit.</p>
          )}
        </div>
      )}
      <div className="details my-4">
        {e.prize && (
          <span>
            <Trophy />
            {price(e)}
          </span>
        )}
        <span>
          <UsersRound />
          {size(e)}
        </span>
        <span>
          <MapPin />
          {e.location}
        </span>
      </div>
      <p>{e.about}</p>
      <div className="flex gap-2 items-center mt-3 text-sm font-semibold">
        <Clock3 size={16} />
        Registration {open(e) ? 'closes' : 'closed'} {date(e.closes, true)}
      </div>
      <div className="stack mt-5">
        {t && (
          <>
            <h3>
              {t.name} · {t.members.length}/{e.max}
            </h3>
            {t.members.map((m) => (
              <div key={m.id} className="flex justify-between text-sm">
                <span>
                  {m.name}
                  {m.id === d.user.id ? ' (you)' : ''}
                </span>
                <b>{m.id === t.owner ? 'Captain' : 'Member'}</b>
              </div>
            ))}
            {!t.registered && open(e) && (
              <>
                {lead && t.members.length < e.max && (
                  <div className="note">
                    Invite code <b>{t.code}</b>{' '}
                    <button
                      className="link"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(t.code)
                          set(true)
                        } catch {
                          set(false)
                        }
                      }}
                    >
                      <Copy />
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    <div>Share privately. Anyone with this code can join.</div>
                  </div>
                )}
                {t.requests.map((r) => (
                  <div className="row" key={r.id}>
                    <span>{r.name} wants to join</span>
                    <button
                      className="link"
                      onClick={Click('accept', { uid: r.id })}
                    >
                      Accept
                    </button>
                    <button
                      className="link"
                      onClick={Click('decline', { uid: r.id })}
                    >
                      Decline
                    </button>
                  </div>
                ))}
                <p>
                  {lead
                    ? t.members.length < e.min
                      ? 'Add ' +
                        (e.min - t.members.length) +
                        ' more member(s) to register.'
                      : 'Review the roster before registering.'
                    : 'Your captain will register the team.'}
                </p>
                {lead && (
                  <Confirm
                    label="Register team"
                    disabled={busy || t.members.length < e.min}
                    title="Confirm registration"
                    body={
                      'Register ' +
                      t.name +
                      ' for ' +
                      e.title +
                      ' with ' +
                      t.members.map((m) => m.name).join(', ') +
                      '? The roster will be locked in this demo.'
                    }
                    act={Click('register', {
                      roster: t.members.map((m) => m.id),
                    })}
                  />
                )}
                {(!lead || t.members.length === 1) && (
                  <Confirm
                    danger
                    label={lead ? 'Delete team' : 'Leave team'}
                    title={lead ? 'Delete your draft team?' : 'Leave the team?'}
                    body="You’ll lose your place on this roster."
                    act={Click('leave')}
                  />
                )}
              </>
            )}
          </>
        )}
        {e.external ? (
          <a
            href={e.external}
            target="_blank"
            rel="noopener noreferrer"
            className="btn"
          >
            Visit organizer <ArrowUpRight />
          </a>
        ) : (
          !t &&
          open(e) && (
            <>
              {pending.map((r) => (
                <div key={r.id} className="note">
                  Request pending · {r.name}{' '}
                  <button
                    className="link"
                    onClick={Click('cancel', { tid: r.id })}
                  >
                    Cancel request
                  </button>
                </div>
              ))}
              {e.min === 1 &&
                (d.user ? (
                  <Confirm
                    label="Register solo"
                    title="Confirm solo registration"
                    body={
                      'Register for ' +
                      e.title +
                      ' as an individual? This locks your entry for this demo competition.'
                    }
                    act={Click('solo')}
                  />
                ) : (
                  <button className="btn" onClick={() => go('details', true)}>
                    Sign in to register solo
                  </button>
                ))}
              {e.max > 1 && (
                <div className="grid grid-cols-2 gap-3">
                  <button className="btn" onClick={() => go('create', true)}>
                    Create team
                  </button>
                  <button
                    className="btn secondary"
                    onClick={() => go('join', true)}
                  >
                    Join a team
                  </button>
                </div>
              )}
              <p className="text-xs">
                Demo registration only. No application goes to an organizer.
              </p>
            </>
          )
        )}
      </div>
    </>
  )
}

const initial = {
  location: 'Anywhere',
  size: 'Any size',
  when: 'Any deadline',
  status: 'Open only',
}
function App() {
  const [d, update] = useState(null),
    [page, setPage] = useState('Explore'),
    [panel, modal] = useState(''),
    [eid, event] = useState(''),
    [after, resume] = useState(null)
  const [err, error] = useState(''),
    [busy, wait] = useState(false),
    [query, search] = useState(''),
    [cat, category] = useState('All'),
    [sort, order] = useState('Recommended'),
    [filters, filter] = useState(initial)
  const input = useRef(null)
  async function refresh() {
    try {
      const r = await api()
      update(r)
      if (!r.user) {
        setPage('Explore')
        if (panel === 'profile' || panel === 'submit') modal('')
      }
    } catch (e) {
      error(e.message)
    }
  }
  useEffect(() => {
    refresh()
    const key = (e) => {
      if (
        e.key === '/' &&
        !document.querySelector('[role=dialog]') &&
        !['INPUT', 'SELECT'].includes(e.target.tagName)
      ) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', key)
    const sync = () => {
      if (!document.hidden && !document.querySelector('[role=dialog]'))
        refresh()
    }
    window.addEventListener('focus', sync)
    const timer = setInterval(sync, 30000)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('focus', sync)
      clearInterval(timer)
    }
  }, [])
  if (!d)
    return (
      <div className="p-10 text-center">
        {err ? (
          <button className="link" onClick={refresh}>
            Try again · {err}
          </button>
        ) : (
          <div
            className="rounded-2xl h-72 bg-slate-100"
            aria-label="Loading competitions"
          />
        )}
      </div>
    )
  const { events, teams, user, saved, pending } = d,
    explore = page === 'Explore'
  const e = events.find((x) => x.id === eid),
    team = (x) => teams.find((t) => t.eid === x.id),
    request = (x) => pending.find((t) => t.eid === x.id)
  const match = (x) => user?.tags.includes(x.type)
  function show(x) {
    event(x.id)
    go('details')
  }
  function go(target, auth = false) {
    error('')
    if (auth && !user) {
      resume({ target })
      modal('auth')
    } else modal(target)
  }
  function clear() {
    filter(initial)
    category('All')
    search('')
    order('Recommended')
  }
  function navTo(p, verified = false) {
    if (p !== 'Explore' && !user && !verified) {
      resume({ page: p })
      modal('auth')
      return
    }
    setPage(p)
    clear()
    go('')
    window.scrollTo(0, 0)
  }
  async function act(data, next = panel) {
    wait(true)
    error('')
    try {
      const nextData = await api(data)
      update(nextData)
      go(next)
      if (data.op === 'logout') navTo('Explore')
      if (data.op === 'profile' && explore) order('Recommended')
    } catch (ex) {
      error(ex.message)
      await refresh()
    } finally {
      wait(false)
    }
  }
  function save(x) {
    if (!user) {
      event(x.id)
      resume({ save: x.id, target: panel })
      modal('auth')
      return
    }
    return act({ op: 'save', eid: x.id, on: !saved.includes(x.id) })
  }
  async function authenticated(value) {
    update(value)
    if (after?.save)
      await act({ op: 'save', on: true, eid: after.save }, after.target)
    else if (after?.page) navTo(after.page, true)
    else if (
      ['create', 'join'].includes(after?.target) &&
      value.teams.some((t) => t.eid === eid)
    )
      go('details')
    else go(after?.target || '')
    resume(null)
  }
  const nFilter = Object.keys(initial).filter(
    (k) => filters[k] !== initial[k],
  ).length
  const list = events
    .filter((x) => {
      const t = team(x)
      if (page === 'My events') return t?.registered
      if (page === 'My teams') return (t && x.max > 1 && !t.solo) || request(x)
      if (page === 'Saved') return saved.includes(x.id)
      return (
        (cat === 'All' || cat === x.type) &&
        [x.title, x.type, x.host, x.location]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase()) &&
        (filters.status === 'All events' || open(x)) &&
        (filters.location === 'Anywhere' || filters.location === x.location) &&
        (filters.size === 'Any size' ||
          (filters.size === 'Solo allowed' ? x.min === 1 : x.max > 1)) &&
        (filters.when === 'Any deadline' ||
          (open(x) && left(x) <= parseInt(filters.when)))
      )
    })
    .sort((a, b) =>
      !explore
        ? (team(a)?.registered ? a.round : a.closes) -
          (team(b)?.registered ? b.round : b.closes)
        : sort === 'Deadline'
          ? a.closes - b.closes
          : sort === 'Prize pool'
            ? (b.prize || 0) - (a.prize || 0)
            : Number(!!match(b)) - Number(!!match(a)),
    )
  const entry = ['details', 'join', 'create', 'submit'].includes(panel)
  return (
    <>
      <header>
        <div className="wrap top">
          <button
            className="logo"
            aria-label="Hustly home"
            onClick={() => navTo('Explore')}
          >
            <img src="/mark.svg" alt="" />
            Hustly
          </button>
          <nav>
            {Object.entries(nav).map(([name, Icon]) => (
              <button
                key={name}
                aria-current={page === name ? 'page' : undefined}
                onClick={() => navTo(name)}
              >
                <Icon />
                {name}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-5">
            {user ? (
              <button
                className="account"
                aria-label="My account"
                onClick={() => go('profile')}
              >
                <span>{user.name.charAt(0).toUpperCase()}</span>
                <b className="max-w-32 truncate">{user.name}</b>
                <ChevronDown size={15} />
              </button>
            ) : (
              <>
                <button
                  className="font-semibold text-sm"
                  onClick={() => {
                    resume(null)
                    go('auth')
                  }}
                >
                  Sign in
                </button>
                <button
                  className="btn"
                  onClick={() => {
                    resume(null)
                    go('signup')
                  }}
                >
                  Get started <ArrowRight />
                </button>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="wrap">
        {explore && <Banner events={events} show={show} />}
        <div className="toolbar">
          <h2>{explore ? 'Explore competitions' : page}</h2>
          {explore ? (
            <div className="actions">
              <div className="search">
                <Search />
                <input
                  aria-label="Search competitions"
                  placeholder="Search competitions..."
                  ref={input}
                  value={query}
                  onChange={pick(search)}
                />
                {query ? (
                  <button aria-label="Clear search" onClick={() => search('')}>
                    <X />
                  </button>
                ) : (
                  <kbd>/</kbd>
                )}
              </div>
              <button className="btn secondary" onClick={() => go('filters')}>
                <SlidersHorizontal /> Filters
                {nFilter ? ' (' + nFilter + ')' : ''}
              </button>
            </div>
          ) : (
            <button className="link" onClick={refresh}>
              <RefreshCw />
              Refresh
            </button>
          )}
        </div>
        {explore ? (
          <div className="filterbar">
            <div className="cats">
              {Object.entries(categories).map(([name, Icon]) => (
                <button
                  key={name}
                  aria-pressed={cat === name}
                  onClick={() => category(name)}
                >
                  <Icon />
                  {name}
                </button>
              ))}
            </div>
            <label className="sort">
              <ArrowDownWideNarrow />
              {sort}
              <ChevronDown size={15} />
              <select
                aria-label="Sort competitions"
                value={sort}
                onChange={pick(order)}
              >
                <option>Recommended</option>
                <option>Deadline</option>
                <option>Prize pool</option>
              </select>
            </label>
          </div>
        ) : (
          <p className="mb-6 text-slate-600">
            {
              {
                'My events':
                  'Confirmed entries only. Open a competition to see your registration and project deadline.',
                'My teams':
                  'Your teams and pending requests across competitions.',
                Saved:
                  'Your bookmarks are private. Saving a competition doesn’t register you.',
              }[page]
            }
          </p>
        )}
        {explore && (nFilter > 0 || query || cat !== 'All') && (
          <div className="mb-4 flex gap-4 items-center text-sm">
            <span>{list.length} results</span>
            <button className="link" onClick={clear}>
              Reset all
            </button>
          </div>
        )}
        {err && !panel && (
          <p role="alert" className="error mb-5">
            {err}
          </p>
        )}
        <section className="cards">
          {list.map((x) => (
            <Card
              key={x.id}
              e={x}
              t={team(x)}
              pending={request(x)}
              teams={page === 'My teams'}
              saved={saved.includes(x.id)}
              matched={explore && match(x)}
              show={show}
              onSave={save}
            />
          ))}
        </section>
        {!list.length && (
          <div className="empty">
            <Compass size={36} />
            <h3>
              {explore
                ? 'No matching competitions'
                : page === 'My events'
                  ? 'No registrations yet'
                  : page === 'Saved'
                    ? 'No saved competitions yet'
                    : 'No teams yet'}
            </h3>
            <button className="btn" onClick={() => navTo('Explore')}>
              {explore ? 'Reset filters' : 'Explore competitions'}
            </button>
          </div>
        )}
        <footer>
          Hustly · Local prototype · Dates in ICT (UTC+7). Sample competitions
          unless marked external.
        </footer>
      </main>
      <D.Root
        open={!!panel}
        onOpenChange={(v) => {
          if (!v && !busy) go('')
        }}
      >
        <D.Portal>
          <D.Overlay className="shade" />
          <D.Content key={panel} aria-describedby={undefined} className="modal">
            <D.Close aria-label="Close" className="close">
              <X size={19} />
            </D.Close>
            {['auth', 'signup'].includes(panel) && (
              <Auth
                done={authenticated}
                back={after?.target ? () => go('details') : null}
                demo={d.demo}
                heading={
                  panel === 'signup'
                    ? 'Get started with Hustly'
                    : after?.page
                      ? 'Sign in to see ' + after.page.toLowerCase()
                      : 'Sign in to Hustly'
                }
              />
            )}
            {entry && e && (
              <Entry
                e={e}
                t={team(e)}
                d={d}
                {...{ go, act, err, busy, panel, save }}
              />
            )}
            {panel === 'filters' && (
              <>
                <D.Title>Filter competitions</D.Title>
                <form
                  onSubmit={form((f) => {
                    filter(f)
                    go('')
                  })}
                >
                  {Object.entries({
                    location: [
                      'Location',
                      'Anywhere',
                      ...new Set(events.map((x) => x.location)),
                    ],
                    size: [
                      'Participation',
                      'Any size',
                      'Solo allowed',
                      'Teams allowed',
                    ],
                    when: [
                      'Application deadline',
                      'Any deadline',
                      '7 days',
                      '14 days',
                      '30 days',
                    ],
                    status: ['Registration', 'Open only', 'All events'],
                  }).map(([k, [title, ...options]]) => (
                    <label key={k}>
                      {title}
                      <select name={k} defaultValue={filters[k]}>
                        {options.map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                  <div className="flex justify-between">
                    <button
                      className="link"
                      type="button"
                      onClick={() => {
                        filter(initial)
                        go('')
                      }}
                    >
                      Reset filters
                    </button>
                    <button className="btn">Apply filters</button>
                  </div>
                </form>
              </>
            )}
            {panel === 'profile' && user && (
              <>
                <D.Title>My account</D.Title>
                <p>{user.email}</p>
                <form
                  onSubmit={(ev) => {
                    ev.preventDefault()
                    const f = new FormData(ev.currentTarget)
                    act(
                      {
                        op: 'profile',
                        name: f.get('name'),
                        tags: f.getAll('tag'),
                      },
                      '',
                    )
                  }}
                >
                  <label>
                    Display name
                    <input
                      name="name"
                      defaultValue={user.name}
                      required
                      maxLength={42}
                    />
                  </label>
                  <fieldset>
                    <legend className="font-semibold">Interests</legend>
                    <p className="mb-4 text-sm">
                      Show these first when sorting by Recommended.
                    </p>
                    {Object.keys(categories)
                      .slice(1)
                      .map((k) => (
                        <label key={k} className="flex gap-2 items-center my-3">
                          <input
                            type="checkbox"
                            name="tag"
                            defaultChecked={user.tags.includes(k)}
                            value={k}
                          />
                          {k}
                        </label>
                      ))}
                  </fieldset>
                  <button className="btn" disabled={busy}>
                    Save preferences
                  </button>
                  <button
                    type="button"
                    className="link"
                    onClick={() => act({ op: 'logout' }, '')}
                  >
                    <LogOut />
                    Sign out
                  </button>
                </form>
              </>
            )}
            {err && (
              <div role="alert" className="error mt-4">
                {err}
              </div>
            )}
          </D.Content>
        </D.Portal>
      </D.Root>
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
