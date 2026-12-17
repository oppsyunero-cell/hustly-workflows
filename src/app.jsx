import { useState, useEffect, useEffectEvent, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import * as D from '@radix-ui/react-dialog'
import * as A from '@radix-ui/react-alert-dialog'
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import {
  Compass,
  CalendarDays,
  UsersRound,
  UserRound,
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
  Phone,
  KeyRound,
  Copy,
  LogOut,
  Star,
  CheckCircle2,
  ArrowLeft,
  ExternalLink,
  RefreshCw,
  Sparkles,
  ClipboardList,
  Plus,
  Trash2,
  AlertTriangle,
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
const price = (e) =>
  e.currency === 'VND'
    ? e.prize.toLocaleString('vi-VN') + ' ₫'
    : '$' + e.prize.toLocaleString('en-US')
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
const art = (e) => '/' + (e.art || (e.id === 'mit' ? 'launch' : e.id)) + '.webp'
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
    .filter((e) => e && open(e))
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
function Card({ ai, e, onSave, show, saved, t, pending, matched, teams }) {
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
            {pending && !t
              ? open(e)
                ? 'Request pending'
                : 'Request expired'
              : stage(e, t)}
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
        {e.org && ai === 'simulated' && (
          <div className="mb-2">
            <Simulated ai={ai} />
          </div>
        )}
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
        {open(e) && t?.requests.length > 0 && (
          <p className="mt-2 text-emerald-700">
            {t.requests.length} join request(s)
          </p>
        )}
        <div className="details">
          {!!e.prize && (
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
// Keep only the short-lived challenge reference and navigation intent in this tab.
// Never persist the code, session cookie or invite code in browser storage.
const authKey = 'hustly-sign-in'
function pendingSignIn() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(authKey))
    if (saved?.expires > Date.now()) return saved
    sessionStorage.removeItem(authKey)
  } catch {
    /* Storage may be disabled. Sign-in still works in memory. */
  }
  return null
}

function Auth({ demo, done, back, heading, challenge, remember }) {
  const [method, setMethod] = useState(challenge?.method || 'email'),
    [value, change] = useState(challenge?.value || ''),
    [otp, setOtp] = useState(challenge?.id ? { id: challenge.id } : null),
    [busy, wait] = useState(false),
    [err, error] = useState(''),
    [seconds, tick] = useState(() =>
      Math.max(
        0,
        Math.ceil(((challenge?.sent || 0) + 30000 - Date.now()) / 1000),
      ),
    )
  const byPhone = method === 'phone'
  const identifier = byPhone ? value.trim().replace(/^0/, '+84') : value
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
      const contact = { [method]: identifier }
      if (code)
        await done(await api({ op: 'verify', ...contact, id: otp.id, code }))
      else {
        const result = await api({ op: 'otp', ...contact })
        setOtp(result)
        remember({ id: result.id, method, value, sent: Date.now() })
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
      <div className="symbol">
        {otp ? <KeyRound /> : byPhone ? <Phone /> : <Mail />}
      </div>
      <D.Title>{otp ? 'Check your code' : heading}</D.Title>
      <p>
        {otp
          ? 'Enter the six-digit code for ' +
            identifier +
            '. It expires in 10 minutes.'
          : byPhone
            ? 'Use your Vietnamese phone number to sign in or create an account.'
            : 'Use your email to sign in or create an account. No password needed.'}
      </p>
      <form key={otp?.id || 'start'} onSubmit={form(({ code }) => send(code))}>
        {demo && !otp && (
          <div className="cats" role="group" aria-label="Sign-in method">
            {['email', 'phone'].map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={method === option}
                disabled={busy}
                onClick={() => {
                  if (method === option) return
                  setMethod(option)
                  change('')
                  error('')
                }}
              >
                {option === 'phone' ? 'Phone' : 'Email'}
              </button>
            ))}
          </div>
        )}
        {!otp ? (
          <label>
            {byPhone ? 'Phone number' : 'Email address'}
            <input
              key={method}
              autoFocus
              type={byPhone ? 'tel' : 'email'}
              placeholder={
                byPhone ? '0912345678 or +84912345678' : 'you@example.com'
              }
              value={value}
              onChange={pick(change)}
              autoComplete={byPhone ? 'tel' : 'email'}
              readOnly={busy}
              aria-describedby={demo ? 'auth-note' : undefined}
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
          <div className="note" id="auth-note">
            {byPhone
              ? 'Demo: no SMS is sent, the code is shown on screen.'
              : 'Demo only. No email is sent.'}
            {otp?.preview ? (
              <b className="block mt-1 text-lg">Test code {otp.preview}</b>
            ) : otp ? (
              ' Use the code shown before reloading or request a new one.'
            ) : byPhone ? (
              ' Phone and email use separate demo accounts.'
            ) : (
              ' Use a fictional address.'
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
              disabled={busy}
              onClick={() => {
                setOtp(null)
                remember(null)
                error('')
              }}
            >
              {byPhone ? 'Change phone number' : 'Change email'}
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
function Setup({ user, busy, finish, signOut }) {
  return (
    <>
      <div className="symbol">
        <UsersRound />
      </div>
      <D.Title>Finish your profile</D.Title>
      <p>
        Signed in as {user.email || user.phone}. Choose the name your teammates
        and organizers will see.
      </p>
      <form onSubmit={form(({ name }) => finish(name))}>
        <label>
          Display name
          <input
            autoFocus
            autoComplete="name"
            name="name"
            required
            maxLength={42}
          />
        </label>
        <button className="btn" disabled={!!busy}>
          Continue <ArrowRight />
        </button>
        <button
          type="button"
          className="link"
          disabled={!!busy}
          onClick={signOut}
        >
          Sign out
        </button>
      </form>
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
function Simulated({ ai }) {
  return ai === 'simulated' ? (
    <span className="chip bg-amber-50 text-amber-900">
      <Sparkles size={13} /> Simulated AI
    </span>
  ) : null
}

function Answer({ item, ai }) {
  return item.a ? (
    <div className="note">
      <div className="flex flex-wrap items-center gap-2 mb-1 text-xs font-semibold">
        {item.by === 'ai' ? (
          <>
            Answered by AI <Simulated ai={ai} />
          </>
        ) : (
          'Answered by organizer'
        )}
      </div>
      <div className="whitespace-pre-wrap">{item.a}</div>
      {item.quote && (
        <blockquote className="mt-3 border-l-2 border-emerald-600 pl-3 text-sm text-slate-700">
          <strong>
            {item.source_field === 'rules'
              ? 'From the rules: '
              : item.source_field === 'faq'
                ? 'From the FAQ: '
                : 'From the listing (' +
                  item.source_field.replaceAll('_', ' ') +
                  '): '}
          </strong>
          “{item.quote}”
        </blockquote>
      )}
    </div>
  ) : (
    <span className="chip bg-amber-50 text-amber-900">
      {item.escalated ? 'Sent to organizer' : 'Awaiting answer'}
    </span>
  )
}

function CompetitionDetails({ e, d, act, go, busy }) {
  const { eligibility, timeline, judging, faq } = e.details
  const [question, setQuestion] = useState('')
  const asked = (d.asked || []).filter((x) => x.eid === e.id)
  async function ask(ev) {
    ev.preventDefault()
    if (await act({ op: 'ask', eid: e.id, q: question.trim() })) setQuestion('')
  }
  return (
    <section className="stack mt-6 border-t border-slate-200 pt-5 text-sm">
      {eligibility.length > 0 && (
        <div>
          <h3>Eligibility</h3>
          <ul className="mt-2 list-disc pl-5 space-y-1">
            {eligibility.map((rule, i) => (
              <li key={i}>{rule}</li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <h3>Timeline</h3>
        <ol className="mt-3 space-y-3 border-l-2 border-emerald-100 pl-4">
          {timeline.map(({ label, date: when, detail }, i) => (
            <li key={i}>
              <b>{label}</b>
              {when && <> · {date(when)}</>}
              {detail && <p>{detail}</p>}
            </li>
          ))}
          <li>
            <b>Submission deadline</b> · {date(e.round, true)}
          </li>
        </ol>
      </div>
      {judging.length > 0 && (
        <div className="space-y-3">
          <h3>Judging criteria</h3>
          {judging.map(({ criterion, weight, description }, i) => (
            <div key={i}>
              <b>
                {criterion} · {weight}%
              </b>
              <p>{description}</p>
            </div>
          ))}
        </div>
      )}
      {faq.length > 0 && (
        <div>
          <h3 className="mb-2">FAQ</h3>
          {faq.map(({ q, a }, i) => (
            <details key={i} className="py-2 border-b border-slate-100">
              <summary>{q}</summary>
              <p className="mt-2 whitespace-pre-wrap">{a}</p>
            </details>
          ))}
        </div>
      )}
      <div>
        <div className="flex items-center flex-wrap gap-2">
          <h3>Ask a question</h3>
          <Simulated ai={d.ai} />
        </div>
        <p className="mt-2">
          AI cites the listing or official rules. Questions without a supporting
          quote go to the organizer.
        </p>
        {d.user ? (
          <form onSubmit={ask} className="mt-3">
            <label>
              Your question
              <textarea
                required
                rows={3}
                maxLength={600}
                value={question}
                placeholder="What should my team submit?"
                onChange={pick(setQuestion)}
                disabled={!!busy}
              />
            </label>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 text-xs">
                {question.length}/600
              </span>
              <button className="btn" disabled={!!busy || !question.trim()}>
                Ask a question
              </button>
            </div>
            {busy === 'ask' && (
              <div className="note" role="status">
                AI is checking the listing… 10–40 s
              </div>
            )}
          </form>
        ) : (
          <button className="link mt-3" onClick={() => go('details', true)}>
            Sign in to ask a question
          </button>
        )}
      </div>
      {!!asked.length && (
        <div className="space-y-4" aria-live="polite">
          <h3>Your questions</h3>
          {asked.map((item) => (
            <div key={item.id} className="space-y-2">
              <b className="block">{item.q}</b>
              <Answer item={item} ai={d.ai} />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function Entry({ e, t, d, go, act, busy, panel, save, viewEvents }) {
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
          {e.org && (
            <div>
              <label htmlFor="entry-pitch">Pitch</label>
              <textarea
                id="entry-pitch"
                rows={5}
                name="pitch"
                defaultValue={t.pitch || ''}
                required
                minLength={20}
                maxLength={2000}
                aria-describedby="pitch-help"
              />
              <span
                id="pitch-help"
                className="text-xs font-normal text-slate-600"
              >
                Describe your project in 20–2,000 characters.
              </span>
            </div>
          )}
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
          {e.type} ·{' '}
          {e.org
            ? 'Organizer event'
            : e.external
              ? 'External event'
              : 'Demo event'}
        </span>
        <button disabled={!!busy} className="link" onClick={() => save(e)}>
          <Bookmark fill={d.saved.includes(e.id) ? 'currentColor' : 'none'} />
          {d.saved.includes(e.id) ? 'Saved' : 'Save'}
        </button>
      </div>
      {e.org && <Simulated ai={d.ai} />}
      <D.Title>{e.title}</D.Title>
      <p>{e.host}</p>
      {t?.registered && (
        <div className="note my-4" aria-live="polite">
          <b className="flex gap-2 items-center">
            <CheckCircle2 size={19} />
            Registered · #{t.id}
          </b>
          <div>
            {t.name} · {date(t.registered, true)}
          </div>
          {viewEvents && (
            <button className="link mt-2" onClick={viewEvents}>
              View in My events <ArrowRight size={15} />
            </button>
          )}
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
        {!!e.prize && (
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
      <div className="stack mt-5" inert={busy === 'ask'}>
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
                      '? This locks the roster and adds the event to My events for every member.'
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
        {!t &&
          !open(e) &&
          pending.map((r) => (
            <div key={r.id} className="note">
              Request expired · {r.name}. Registration is closed.{' '}
              <button className="link" onClick={Click('cancel', { tid: r.id })}>
                Dismiss
              </button>
            </div>
          ))}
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
                      ' as an individual? This locks your entry and adds it to My events.'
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
              {!e.org && (
                <p className="text-xs">
                  Demo registration only. No application goes to an organizer.
                </p>
              )}
            </>
          )
        )}
      </div>
      {e.org && <CompetitionDetails {...{ e, d, act, go, busy }} />}
    </>
  )
}

function NewCompetition({ act, busy, select }) {
  const [brief, setBrief] = useState('')
  async function create(ev) {
    ev.preventDefault()
    const next = await act({ op: 'draft', brief: brief.trim() }, '')
    if (next) select(next.listings[0].id)
  }
  return (
    <>
      <div className="symbol">
        <Sparkles />
      </div>
      <D.Title>New competition</D.Title>
      <p>
        Paste your brief to draft the listing, judging criteria and FAQ. You can
        edit everything before publishing.
      </p>
      <form onSubmit={create}>
        <label>
          Competition brief
          <textarea
            rows={8}
            required
            minLength={40}
            maxLength={20000}
            aria-describedby="brief-length"
            disabled={!!busy}
            value={brief}
            onChange={pick(setBrief)}
            placeholder="Include the host, dates, team size, prizes and how entries will be judged."
          />
        </label>
        <p id="brief-length" className="flex justify-between gap-3">
          <span>At least 40 characters</span>
          <span>{brief.length.toLocaleString('en-US')}/20,000</span>
        </p>
        {busy === 'draft' && (
          <div role="status" className="note">
            AI is drafting… 10–40 s
          </div>
        )}
        <button className="btn" disabled={!!busy || brief.trim().length < 40}>
          <Sparkles /> Draft with AI
        </button>
      </form>
    </>
  )
}

// Mirror the server's normalization limits so edits aren't silently truncated.
const fieldLengths = {
  title: 120,
  host: 120,
  location: 80,
  rule: 200,
  label: 80,
  detail: 240,
  criterion: 80,
  description: 240,
  q: 240,
  a: 800,
}
const groups = {
  eligibility: {
    title: 'Eligibility',
    add: 'rule',
    limit: 10,
    fields: [['rule', 'Rule']],
  },
  timeline: {
    title: 'Timeline',
    add: 'milestone',
    limit: 12,
    fields: [
      ['label', 'Milestone'],
      ['date', 'Date', 'date'],
      ['detail', 'Details', 'textarea'],
    ],
  },
  judging: {
    title: 'Judging criteria',
    add: 'criterion',
    limit: 8,
    fields: [
      ['criterion', 'Criterion'],
      ['weight', 'Weight (%)', 'number'],
      ['description', 'Description', 'textarea'],
    ],
  },
  faq: {
    title: 'FAQ',
    add: 'question',
    limit: 20,
    fields: [
      ['q', 'Question'],
      ['a', 'Answer', 'textarea'],
    ],
  },
}

function DraftRows({ name, rows, change }) {
  const { title, add, fields, limit } = groups[name]
  const sum =
    name === 'judging' && rows.reduce((n, row) => n + Number(row.weight), 0)
  function append() {
    const empty = Object.fromEntries(
      fields.map(([key]) => [key, key === 'weight' ? 0 : '']),
    )
    change([...rows, name === 'eligibility' ? '' : empty])
  }
  return (
    <section className="card org-section">
      <div className="org-line">
        <h3>{title}</h3>
        {name === 'judging' && (
          <span
            role="status"
            className={cn(
              'chip',
              sum === 100
                ? 'bg-emerald-50 text-emerald-800'
                : 'bg-amber-50 text-amber-900',
            )}
          >
            Total {sum}% / 100%
          </span>
        )}
      </div>
      {rows.map((row, i) => (
        <div key={i} className="draft-row">
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map(([key, label, type = 'text']) => {
              const Control = type === 'textarea' ? 'textarea' : 'input'
              return (
                <label
                  key={key}
                  className={cn(
                    (fields.length < 3 || type === 'textarea') &&
                      'sm:col-span-2',
                  )}
                >
                  {label}
                  <Control
                    id={'draft-' + name + '.' + i + '.' + key}
                    type={Control === 'input' ? type : undefined}
                    maxLength={fieldLengths[key]}
                    {...(type === 'number' && { min: 0, max: 100 })}
                    value={(name === 'eligibility' ? row : row[key]) ?? ''}
                    onChange={({ target }) => {
                      const value =
                        type === 'number' && target.value !== ''
                          ? Number(target.value)
                          : target.value
                      change(
                        rows.map((r, j) =>
                          j !== i
                            ? r
                            : name === 'eligibility'
                              ? value
                              : { ...r, [key]: value },
                        ),
                      )
                    }}
                  />
                </label>
              )
            })}
          </div>
          <button
            className="link text-slate-600 self-start mt-8 p-2"
            type="button"
            aria-label={'Remove ' + add + ' ' + (i + 1)}
            onClick={() => change(rows.filter((_, j) => i !== j))}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      <button
        id={'add-' + name}
        type="button"
        disabled={rows.length >= limit}
        className="link self-start py-1"
        onClick={append}
      >
        <Plus /> Add {add}
        {rows.length >= limit && ' (limit reached)'}
      </button>
    </section>
  )
}

function focusIssue(field) {
  const path = field.replace(/^draft\./, '').replace(/\[(\d+)\]/g, '.$1')
  const [key, index, part] = path.split('.')
  const group = Object.hasOwn(groups, key) && groups[key]
  const target = group
    ? document.getElementById(
        'draft-' +
          key +
          '.' +
          (Number(index) || 0) +
          '.' +
          (part || group.fields[0][0]),
      ) ||
      document.getElementById('draft-' + key + '.0.' + group.fields[0][0]) ||
      document.getElementById('add-' + key)
    : document.getElementById('draft-' + key)
  target?.focus()
  target?.scrollIntoView({ block: 'center' })
}

// Only offer direct edits for values the corresponding control can represent.
function ruleValue({ field, rules_value: value }) {
  if (field === 'min' || field === 'max')
    return /^(?:[1-9]|10)$/.test(value) ? Number(value) : null
  if (field === 'registration_deadline' || field === 'submission_deadline') {
    const date = new Date(value + 'T00:00:00Z')
    return Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
      ? value
      : null
  }
  if (field === 'prize' && /^\d+$/.test(value) && Number(value) <= 1e12)
    return Number(value)
  if (field === 'currency' && ['USD', 'VND'].includes(value)) return value
  if (field === 'type' && Object.keys(categories).slice(1).includes(value))
    return value
  if (
    ['title', 'host', 'location', 'summary'].includes(field) &&
    value.length <= (fieldLengths[field] ?? 400)
  )
    return value
  return null
}

function RuleConflict({ item, resolve }) {
  const value = ruleValue(item)
  const label =
    item.field === 'min'
      ? 'Minimum team size'
      : item.field === 'max'
        ? 'Maximum team size'
        : item.field.replaceAll('_', ' ')
  return (
    <li className="space-y-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
      <button
        className="link text-left capitalize"
        onClick={() => focusIssue(item.field)}
      >
        {label}
      </button>
      <dl className="grid grid-cols-2 gap-3">
        <div>
          <dt className="text-xs font-semibold">Listing says</dt>
          <dd>{item.listing_value || 'Not set'}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold">Rules say</dt>
          <dd>{item.rules_value}</dd>
        </div>
      </dl>
      <blockquote className="border-l-2 border-amber-500 pl-3">
        “{item.rules_quote}”
      </blockquote>
      {item.note && <p>{item.note}</p>}
      {value === null && (
        <p className="text-xs">
          {['min', 'max'].includes(item.field)
            ? 'Team sizes must be between 1 and 10. Review this field manually.'
            : 'Review this field manually.'}
        </p>
      )}
      <div className="org-line">
        <button
          className="link"
          disabled={value === null}
          onClick={() => resolve(value)}
        >
          Use rules value
        </button>
        <button
          className="link text-current underline"
          onClick={() => resolve(null)}
        >
          Dismiss
        </button>
      </div>
    </li>
  )
}

function Issues({ checks, issues, dismiss, ai, conflicts, resolve, compared }) {
  function issue(item, i, hard) {
    const blocker = hard || item.severity === 'blocker'
    return (
      <li
        key={i}
        className={cn(
          'rounded-xl p-3 text-sm',
          blocker ? 'error' : 'bg-amber-50 text-amber-900',
        )}
      >
        <button
          className="block text-left w-full"
          onClick={() => focusIssue(item.field)}
        >
          <span className="flex items-center gap-1.5 font-semibold mb-1">
            <AlertTriangle size={15} />{' '}
            {hard ? 'Required' : blocker ? 'Blocker' : 'Warning'} · {item.field}
          </span>
          {item.message}
        </button>
        {!hard && (
          <button
            className="link mt-2 text-current underline"
            onClick={() => dismiss(i)}
          >
            Dismiss
          </button>
        )}
      </li>
    )
  }
  return (
    <section className="card org-section">
      <h3>Issues</h3>
      {(compared || conflicts.length > 0) && (
        <>
          <div className="org-line">
            <h4 className="text-sm font-semibold" role="status">
              Rule conflicts ({conflicts.length})
            </h4>
            <Simulated ai={ai} />
          </div>
          {conflicts.length > 0 ? (
            <ul className="space-y-3">
              {conflicts.map((item, i) => (
                <RuleConflict
                  key={i}
                  item={item}
                  resolve={(value) => resolve(i, value)}
                />
              ))}
            </ul>
          ) : (
            <p className="text-sm">No quoted conflicts to review.</p>
          )}
        </>
      )}
      <h4 className="text-sm font-semibold">
        Listing checks ({checks.length})
      </h4>
      {checks.length ? (
        <ul className="space-y-2">{checks.map((x, i) => issue(x, i, true))}</ul>
      ) : (
        <p className="flex gap-2 items-center text-sm text-emerald-800">
          <CheckCircle2 size={17} /> Saved draft passes all checks.
        </p>
      )}
      <div className="org-line border-t border-slate-100 pt-3">
        <h4 className="text-sm font-semibold">AI findings ({issues.length})</h4>
        <Simulated ai={ai} />
      </div>
      {issues.length > 0 && (
        <ul className="space-y-2">
          {issues.map((x, i) => issue(x, i, false))}
        </ul>
      )}
    </section>
  )
}

function DraftEditor({ listing, edits, edit, act, busy, ai }) {
  const [note, setNote] = useState('')
  const [compared, setCompared] = useState(false)
  const { id: lid, checks } = listing
  const published = listing.status === 'published'
  const draft = edits || listing.draft
  const otherEdits =
    edits &&
    JSON.stringify({ ...edits, rules: listing.draft.rules }) !==
      JSON.stringify(listing.draft)
  const conflicts = draft.rules === listing.draft.rules ? draft.conflicts : []
  const change = (key, value) => edit({ ...draft, [key]: value })
  async function reconcile(ev) {
    ev.preventDefault()
    if (await act({ op: 'reconcile', lid, rules: draft.rules })) {
      edit(null)
      setCompared(true)
    }
  }
  function resolve(i, value) {
    edit({
      ...draft,
      ...(value !== null && { [conflicts[i].field]: value }),
      conflicts: conflicts.filter((_, j) => i !== j),
    })
  }
  function field(key, label, type = 'text') {
    const props = {
      id: 'draft-' + key,
      value: draft[key] ?? '',
      onChange: pick((value) =>
        change(key, type === 'number' && value !== '' ? Number(value) : value),
      ),
    }
    return (
      <label>
        {label}
        {key === 'type' ? (
          <select {...props}>
            <option value="">Choose a type</option>
            {Object.keys(categories)
              .slice(1)
              .map((x) => (
                <option key={x}>{x}</option>
              ))}
          </select>
        ) : key === 'summary' ? (
          <textarea {...props} rows={4} maxLength={400} />
        ) : (
          <input
            {...props}
            type={type}
            maxLength={fieldLengths[key]}
            {...(type === 'number' &&
              (key === 'prize' ? { min: 0, max: 1e12 } : { min: 1, max: 10 }))}
          />
        )}
      </label>
    )
  }
  async function save(ev) {
    ev.preventDefault()
    const payload = {
      ...draft,
      min: Number(draft.min),
      max: Number(draft.max),
      prize: Number(draft.prize),
      judging: draft.judging.map((row) => ({
        ...row,
        weight: Number(row.weight),
      })),
    }
    if (await act({ op: 'listing', lid, draft: payload })) edit(null)
  }
  async function revise(ev) {
    ev.preventDefault()
    if (await act({ op: 'revise', lid, note: note.trim() })) setNote('')
  }
  return (
    <>
      <div className="editor-grid">
        <form className="stack min-w-0" id="draft-editor" onSubmit={save}>
          <section className="card org-section">
            <div className="org-line">
              <h3>Competition details</h3>
              <Simulated ai={ai} />
            </div>
            {field('title', 'Title')}
            <div className="grid gap-4 sm:grid-cols-2">
              {field('host', 'Host')}
              {field('type', 'Type')}
              {field('location', 'Location')}
              <div className="grid grid-cols-2 gap-3">
                {field('prize', 'Prize pool', 'number')}
                <label>
                  Currency
                  <select
                    id="draft-currency"
                    value={draft.currency ?? 'VND'}
                    onChange={pick((value) => change('currency', value))}
                  >
                    <option>VND</option>
                    <option>USD</option>
                  </select>
                </label>
              </div>
              {field('min', 'Minimum team size', 'number')}
              {field('max', 'Maximum team size', 'number')}
              {field('registration_deadline', 'Registration deadline', 'date')}
              {field('submission_deadline', 'Submission deadline', 'date')}
            </div>
            {field('summary', 'Summary')}
            <span className="text-xs text-slate-600 -mt-2 text-right">
              {draft.summary.length}/400
            </span>
          </section>
          {Object.keys(groups).map((name) => (
            <DraftRows
              key={name}
              name={name}
              rows={draft[name]}
              change={(rows) => change(name, rows)}
            />
          ))}
        </form>
        <aside className="stack min-w-0">
          <form className="card org-section" onSubmit={reconcile}>
            <div className="org-line">
              <h3>Official rules</h3>
              <Simulated ai={ai} />
            </div>
            <label>
              Rules text (optional)
              <textarea
                rows={5}
                maxLength={20000}
                value={draft.rules}
                aria-describedby="rules-help"
                onChange={pick((rules) => {
                  setCompared(false)
                  change('rules', rules)
                })}
                placeholder="Paste the official rules to check dates, team sizes and other requirements."
              />
            </label>
            <p id="rules-help" className="text-xs text-slate-600">
              {otherEdits
                ? 'Save your other edits before comparing.'
                : 'Comparing saves these rules for Q&A. You choose which listing fields to update.'}{' '}
              {draft.rules.length.toLocaleString('en-US')}/20,000
            </p>
            <button
              className="btn secondary"
              disabled={!!otherEdits || !draft.rules.trim()}
            >
              <Sparkles /> Compare rules
            </button>
            {busy === 'reconcile' && (
              <p role="status" className="note">
                AI is comparing rules… 10–40 s
              </p>
            )}
          </form>
          <Issues
            checks={checks}
            issues={draft.issues}
            {...{ ai, conflicts, resolve, compared }}
            dismiss={(i) =>
              change(
                'issues',
                draft.issues.filter((_, j) => i !== j),
              )
            }
          />
          <form className="card org-section" onSubmit={revise}>
            <label>
              Revision instructions
              <textarea
                value={note}
                required
                rows={3}
                maxLength={1000}
                onChange={pick(setNote)}
                placeholder="Set teams to 2–4 members and add a mentor round."
              />
            </label>
            <button
              className="btn secondary"
              disabled={!!edits || !note.trim()}
            >
              <Sparkles /> Revise with AI
            </button>
            {busy === 'revise' && (
              <div role="status" className="note">
                AI is revising… 10–40 s
              </div>
            )}
          </form>
        </aside>
      </div>
      <div className="editor-actions">
        <p className="text-sm text-slate-600" role="status">
          {edits
            ? published
              ? 'Saving updates the live listing. Changing criteria or weights clears all reviews.'
              : 'Save changes to recheck the draft before revising or publishing.'
            : checks.length
              ? 'Resolve the publish checks and save before publishing.'
              : 'All changes saved.'}
        </p>
        <div className="flex items-center gap-3">
          <button
            className="btn secondary"
            form="draft-editor"
            disabled={!edits}
          >
            {busy === 'listing' ? 'Saving…' : 'Save'}
          </button>
          {!published && (
            <Confirm
              label="Publish"
              title="Publish this competition?"
              body="Students will see this listing in Explore and can register while registration is open."
              disabled={!!edits || checks.length > 0 || !!busy}
              act={() => act({ op: 'publish', lid })}
            />
          )}
        </div>
      </div>
    </>
  )
}

const scoreOf = ({ review }) => review?.override ?? review?.total
function Submission({ entry, rank, act, lid }) {
  const { review, team, members, link, pitch, sample, tid } = entry
  const override = (total) => act({ op: 'override', lid, tid, total })
  return (
    <tr>
      <td>
        <div className="flex gap-2 items-center flex-wrap">
          <b className="text-base">
            {scoreOf(entry) != null && '#' + rank + ' · '}
            {team}
          </b>
          {sample && <span className="chip">Sample</span>}
        </div>
        <p className="my-2 text-slate-600">{members.join(', ')}</p>
        <a
          className="link"
          href={link}
          target="_blank"
          rel="noopener noreferrer"
        >
          View project <ExternalLink />
        </a>
        <details className="mt-3">
          <summary>Pitch</summary>
          <p className="whitespace-pre-wrap mt-1">{pitch}</p>
        </details>
        <p className="excerpt mt-1 line-clamp-2 text-slate-600">{pitch}</p>
      </td>
      <td>
        {review?.total != null || review?.flags.length ? (
          <>
            <p>{review.summary}</p>
            <div className="flex flex-wrap gap-2 mt-3">
              {review.flags.map((flag, i) => (
                <span key={i} className="chip bg-amber-50 text-amber-900">
                  <AlertTriangle size={14} />
                  {flag}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {review.scores.map(({ criterion, score, reason }, i) => (
                <details key={i} className="score">
                  <summary className="chip bg-emerald-50 text-emerald-900">
                    {criterion} · {score}/5 <ChevronDown size={14} />
                  </summary>
                  <p className="my-2 text-slate-600">{reason}</p>
                </details>
              ))}
            </div>
          </>
        ) : (
          <p className="text-slate-600">Not screened yet</p>
        )}
      </td>
      <td>
        <p className="text-base font-semibold tabular-nums">
          {scoreOf(entry) == null ? 'Not scored' : scoreOf(entry) + ' / 100'}
          {review?.override != null && (
            <span className="chip ml-2">Overridden</span>
          )}
        </p>
        {review?.override != null && review.total != null && (
          <p className="text-slate-600 mt-1">AI score · {review.total}</p>
        )}
        <form
          key={review?.override ?? 'none'}
          className="mt-3"
          onSubmit={form(({ total }) =>
            override(total === '' ? null : Number(total)),
          )}
        >
          <label>
            Override
            <input
              type="number"
              name="total"
              min="0"
              max="100"
              step="1"
              placeholder="0–100"
              defaultValue={review?.override ?? ''}
            />
          </label>
          <div className="flex gap-4 mt-2">
            <button className="link">Apply</button>
            {review?.override != null && (
              <button
                type="button"
                className="link"
                onClick={() => override(null)}
              >
                Clear
              </button>
            )}
          </div>
        </form>
      </td>
    </tr>
  )
}

function Submissions({ listing, ai, act, busy, demo }) {
  const { id: lid, entries, screened } = listing
  const ranked = [...entries].sort(
    (a, b) => (scoreOf(b) ?? -1) - (scoreOf(a) ?? -1),
  )
  return (
    <div className="stack">
      <div className="org-line">
        <div className="flex items-center flex-wrap gap-2 text-sm text-slate-600">
          {screened ? 'Screened ' + date(screened, true) : 'No screening yet'}
          <Simulated ai={ai} />
        </div>
        <div className="flex flex-wrap gap-3">
          {demo && !entries.some((x) => x.sample) && (
            <button
              className="btn secondary"
              onClick={() => act({ op: 'samples', lid })}
            >
              <Plus /> Add sample submissions
            </button>
          )}
          <button
            className="btn"
            disabled={!entries.length}
            onClick={() => act({ op: 'screen', lid })}
          >
            <Sparkles /> Screen with AI
          </button>
        </div>
      </div>
      {busy === 'screen' && (
        <div role="status" className="note">
          AI is screening submissions… 10–40 s
        </div>
      )}
      {!entries.length ? (
        <div className="empty card">
          <ClipboardList size={32} />
          <h3>No submissions yet</h3>
          <p className="text-sm text-slate-600">
            Projects will appear here when participants submit them.
          </p>
        </div>
      ) : (
        <div className="card">
          <table className="submissions">
            <caption className="sr-only">
              Submissions ranked by final score
            </caption>
            <thead>
              <tr>
                <th scope="col">Team and project</th>
                <th scope="col">AI review</th>
                <th scope="col">Final score</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((entry, i) => (
                <Submission
                  key={entry.tid}
                  {...{ entry, lid, act }}
                  rank={i + 1}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function Question({ item, lid, ai, act }) {
  const [answer, setAnswer] = useState('')
  const [editing, setEditing] = useState(false)
  async function reply({ faq }) {
    if (
      await act({
        op: 'reply',
        lid,
        qid: item.id,
        a: answer.trim(),
        faq: !!faq,
      })
    ) {
      setAnswer('')
      setEditing(false)
    }
  }
  return (
    <article className="card org-section">
      <div className="org-line text-sm text-slate-600">
        <span>
          {item.name} · {date(item.at, true)}
        </span>
        {!item.a && (
          <span className="chip bg-amber-50 text-amber-900">
            {item.escalated ? 'Escalated' : 'Unanswered'}
          </span>
        )}
      </div>
      <h3>{item.q}</h3>
      {item.a && <Answer item={item} ai={ai} />}
      {item.a && !editing ? (
        <button
          className="link self-start"
          onClick={() => {
            setAnswer(item.a)
            setEditing(true)
          }}
        >
          Edit answer
        </button>
      ) : (
        <form className="stack" onSubmit={form(reply)}>
          <label>
            Your answer
            <textarea
              required
              maxLength={800}
              rows={3}
              value={answer}
              onChange={pick(setAnswer)}
            />
          </label>
          <div className="org-line">
            <label className="flex items-center gap-2">
              <input name="faq" type="checkbox" />
              Add to FAQ
            </label>
            <div className="flex gap-3">
              {editing && (
                <button
                  type="button"
                  className="link"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </button>
              )}
              <button className="btn" disabled={!answer.trim()}>
                Reply
              </button>
            </div>
          </div>
        </form>
      )}
    </article>
  )
}

function counts(rows) {
  return {
    teams: rows.filter((r) => !r.solo).length,
    solo: rows.filter((r) => r.solo).length,
    people: rows.reduce((n, r) => n + r.members.length, 0),
    submitted: rows.filter((r) => r.submitted).length,
  }
}

function RegistrationSummary({ rows }) {
  const { people, submitted } = counts(rows)
  return (
    <span className="block text-sm text-emerald-800 mt-2">
      {rows.length} {rows.length === 1 ? 'registration' : 'registrations'} ·{' '}
      {people} {people === 1 ? 'participant' : 'participants'} · {submitted}{' '}
      {submitted === 1 ? 'submission' : 'submissions'}
    </span>
  )
}

function Registrations({ listing }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const rows = listing.registrations
  const { teams, solo, people, submitted } = counts(rows)
  const term = query.trim().toLowerCase()
  const results = rows.filter(
    (r) =>
      (status === 'all' || !!r.submitted === (status === 'submitted')) &&
      [r.team, '#' + r.tid, ...r.members.map((m) => m.name)].some((v) =>
        v.toLowerCase().includes(term),
      ),
  )
  const ended =
    Date.parse(listing.draft.submission_deadline + 'T23:59:59.999+07:00') <=
    Date.now()
  return (
    <section className="stack" aria-label="Registration roster">
      <dl className="registration-totals" aria-live="polite">
        {[
          ['Teams', teams, UsersRound],
          ['Solo entries', solo, UserRound],
          ['Participants', people, ClipboardList],
          ['Submissions', submitted, CheckCircle2],
        ].map(([label, number, Icon]) => (
          <div key={label}>
            <dt>
              <Icon size={16} />
              {label}
            </dt>
            <dd>{number}</dd>
          </div>
        ))}
      </dl>
      {!rows.length ? (
        <div className="empty card">
          <UsersRound size={32} />
          <h3>No registrations yet</h3>
          <p className="text-sm text-slate-600">
            Confirmed teams and solo participants will appear here, even before
            they submit.
          </p>
        </div>
      ) : (
        <>
          <div className="roster-tools">
            <div className="search">
              <Search />
              <input
                type="search"
                aria-label="Search registrations"
                placeholder="Team, participant or receipt"
                value={query}
                onChange={pick(setQuery)}
              />
            </div>
            <select
              aria-label="Filter submissions"
              value={status}
              onChange={pick(setStatus)}
            >
              <option value="all">All registrations</option>
              <option value="submitted">Submitted</option>
              <option value="missing">No submission</option>
            </select>
          </div>
          <div className="card">
            <div className="roster-row roster-head" aria-hidden="true">
              <span>Registration</span>
              <span>Participants</span>
              <span>Project</span>
            </div>
            {results.map((r) => (
              <article key={r.tid} className="roster-row">
                <div>
                  <span className="text-xs font-semibold text-emerald-800">
                    {r.solo ? 'Solo' : 'Team'} · #{r.tid}
                  </span>
                  <h3 className="text-base my-1">
                    {r.solo ? r.members[0].name : r.team}
                  </h3>
                  <time className="text-xs text-slate-600">
                    {date(r.registered, true)}
                  </time>
                </div>
                <ul
                  className={cn('grid gap-2', r.solo && 'max-[740px]:hidden')}
                >
                  {r.members.map((m, i) => (
                    <li key={i} className="flex items-center flex-wrap gap-2">
                      <span>{m.name}</span>
                      {!r.solo && m.captain && (
                        <span className="chip">Captain</span>
                      )}
                    </li>
                  ))}
                </ul>
                <div>
                  <span
                    className={cn(
                      'chip',
                      r.submitted
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'bg-amber-50 text-amber-900',
                    )}
                  >
                    {r.submitted
                      ? 'Submitted'
                      : ended
                        ? 'Deadline passed'
                        : 'Awaiting submission'}
                  </span>
                  {!!r.submitted && (
                    <time className="block text-xs text-slate-600 mt-2">
                      {date(r.submitted, true)}
                    </time>
                  )}
                </div>
              </article>
            ))}
            {!results.length && (
              <p role="status" className="p-6">
                No matching registrations.
              </p>
            )}
          </div>
        </>
      )}
      {listing.entries.some((x) => x.sample) && (
        <p className="text-sm text-slate-600">
          Totals exclude sample projects. Find them under Submissions.
        </p>
      )}
    </section>
  )
}

function Published({ listing, ai, act, busy, edits, edit, select, demo }) {
  const [tab, setTab] = useState('Registrations')
  const priority = (x) => (x.a ? 2 : x.escalated ? 0 : 1)
  const questions = [...listing.questions].sort(
    (a, b) => priority(a) - priority(b),
  )
  return (
    <div className="stack">
      <div
        className="cats listing-sections mb-2 flex-wrap"
        role="group"
        aria-label="Listing sections"
      >
        {['Registrations', 'Submissions', 'Questions', 'Edit listing'].map(
          (name) => (
            <button
              key={name}
              aria-pressed={tab === name}
              onClick={() => {
                if (name !== tab && (!edits || select(listing.id))) setTab(name)
              }}
            >
              {name}
            </button>
          ),
        )}
      </div>
      {tab === 'Edit listing' ? (
        <DraftEditor {...{ listing, edits, edit, act, busy, ai }} />
      ) : tab === 'Registrations' ? (
        <Registrations listing={listing} />
      ) : tab === 'Submissions' ? (
        <Submissions {...{ listing, ai, act, busy, demo }} />
      ) : (
        <div className="stack max-w-3xl">
          {questions.map((item) => (
            <Question key={item.id} lid={listing.id} {...{ item, ai, act }} />
          ))}
          {!questions.length && (
            <div className="note">
              No questions yet. Students can ask from the competition page.
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Status({ listing }) {
  return listing.status === 'published' ? (
    <span className="chip bg-emerald-50 text-emerald-800">
      <CheckCircle2 size={14} /> Published
    </span>
  ) : (
    <span className="chip">Draft</span>
  )
}

function Organize({
  d,
  lid,
  select,
  go,
  act,
  busy,
  edits,
  edit,
  view,
  err,
  refresh,
}) {
  const alert = useRef(null)
  useEffect(() => {
    if (err) alert.current?.scrollIntoView({ block: 'center' })
  }, [err])
  const { listings = [], ai } = d
  const listing = listings.find((x) => x.id === lid)
  const published = listing?.status === 'published'
  return (
    <fieldset disabled={!!busy} className="organize min-w-0 mt-9">
      {listing && (
        <button className="link mb-4" onClick={() => select(null)}>
          <ArrowLeft /> All competitions
        </button>
      )}
      <div className="toolbar">
        <div className="flex gap-3 flex-wrap items-center min-w-0">
          <h2>
            {listing
              ? listing.draft.title || 'Untitled competition'
              : 'Organize'}
          </h2>
          {listing && <Status listing={listing} />}
        </div>
        <div className="flex flex-wrap gap-4 shrink-0">
          {(!listing || published) && (
            <button className="link" onClick={refresh}>
              <RefreshCw /> Refresh
            </button>
          )}
          {listing ? (
            published && (
              <button
                className="btn secondary"
                onClick={() => view(listing.eid)}
              >
                View in Explore <ArrowUpRight />
              </button>
            )
          ) : (
            <button className="btn" onClick={() => go('brief')}>
              <Plus /> New competition
            </button>
          )}
        </div>
      </div>
      {err && (
        <p ref={alert} className="error mb-4" role="alert">
          {err}
        </p>
      )}
      {!listing ? (
        <section className="stack">
          {!listings.length && (
            <div className="empty card">
              <div className="symbol">
                <ClipboardList />
              </div>
              <h3>No competitions yet</h3>
              <p className="text-slate-600 text-sm max-w-sm">
                Start with a brief. AI will draft your listing and flag missing
                information before you publish.
              </p>
            </div>
          )}
          {listings.map((x) => (
            <button
              key={x.id}
              className="card listing"
              onClick={() => select(x.id)}
            >
              <div className="min-w-0">
                <div className="flex gap-2 items-center flex-wrap">
                  <Status listing={x} />
                  <Simulated ai={ai} />
                </div>
                <span className="block mt-2 text-xl font-bold">
                  {x.draft.title || 'Untitled competition'}
                </span>
                <span className="block mt-1 text-sm text-slate-600">
                  Updated {date(x.updated, true)}
                </span>
                {x.eid && <RegistrationSummary rows={x.registrations} />}
              </div>
              <ChevronRight />
            </button>
          ))}
        </section>
      ) : published ? (
        <Published
          key={listing.id}
          demo={d.demo}
          {...{ listing, ai, act, busy, edits, edit, select }}
        />
      ) : (
        <DraftEditor
          key={listing.id}
          {...{ listing, edits, edit, act, busy, ai }}
        />
      )}
    </fieldset>
  )
}

const initial = {
  location: 'Anywhere',
  size: 'Any size',
  when: 'Any deadline',
  status: 'Open only',
}
function App() {
  const [challenge, setChallenge] = useState(pendingSignIn)
  const [d, update] = useState(null),
    [page, setPage] = useState('Explore'),
    [lid, setLid] = useState(null),
    [edits, edit] = useState(null),
    [panel, modal] = useState(challenge?.id ? 'auth' : ''),
    [eid, event] = useState(challenge?.eid || ''),
    [after, resume] = useState(challenge?.after || null)
  const [err, error] = useState(''),
    [busy, wait] = useState(false),
    [query, search] = useState(''),
    [cat, category] = useState('All'),
    [sort, order] = useState('Recommended'),
    [filters, filter] = useState(initial)
  const input = useRef(null)
  const version = useRef(0)
  const uid = d?.user?.id
  function remember(value) {
    const next = value && { ...value, eid, after, expires: Date.now() + 600000 }
    setChallenge(next)
    try {
      if (next) sessionStorage.setItem(authKey, JSON.stringify(next))
      else sessionStorage.removeItem(authKey)
    } catch {
      /* Continue in memory when storage is disabled. */
    }
  }
  async function refresh() {
    const request = ++version.current
    try {
      const r = await api()
      if (
        request !== version.current ||
        document.querySelector('[role=alertdialog]')
      )
        return
      update(r)
      if (d && uid !== r.user?.id) {
        setLid(null)
        edit(null)
        setPage('Explore')
        modal('')
        remember(null)
        resume(null)
      }
      if (r.user?.needsName) modal('setup')
      else if (r.user && (panel === 'auth' || panel === 'setup')) {
        modal('')
        remember(null)
      }
    } catch (e) {
      if (request === version.current) error(e.message)
    }
  }
  // Keep the current roster visible during confirmation. The server rechecks
  // the exact IDs transactionally if another member joins before the click.
  const sync = useEffectEvent(() => {
    if (
      busy ||
      ['auth', 'signup', 'setup'].includes(panel) ||
      document.hidden ||
      document.querySelector('[role=alertdialog]')
    )
      return
    refresh()
  })
  useEffect(() => {
    refresh()
    const key = (e) => {
      if (
        e.key === '/' &&
        !document.querySelector('[role=dialog]') &&
        !['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)
      ) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  useEffect(() => {
    if (uid) sync()
  }, [uid, page, panel, lid])
  useEffect(() => {
    const stream =
      uid && window.EventSource ? new EventSource('/api/updates') : null
    const reload = () => sync()
    if (stream) {
      stream.onopen = reload
      stream.onmessage = reload
    }
    window.addEventListener('focus', reload)
    document.addEventListener('visibilitychange', reload)
    const timer = setInterval(reload, 30000)
    const fallback =
      uid &&
      setInterval(() => {
        if (stream?.readyState !== 1) reload()
      }, 3000)
    return () => {
      stream?.close()
      window.removeEventListener('focus', reload)
      document.removeEventListener('visibilitychange', reload)
      clearInterval(timer)
      clearInterval(fallback)
    }
  }, [uid])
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
    explore = page === 'Explore',
    organizing = page === 'Organize' && user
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
    if (panel === 'auth' || panel === 'signup') remember(null)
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
  function selectListing(id) {
    if (edits && !window.confirm('Discard unsaved changes to this draft?'))
      return false
    edit(null)
    setLid(id)
    error('')
    window.scrollTo(0, 0)
    return true
  }
  function navTo(p, verified = false) {
    if (organizing && !selectListing(null)) return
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
    version.current++
    wait(data.op)
    error('')
    try {
      const nextData = await api(data)
      version.current++
      update(nextData)
      go(next)
      if (data.op === 'logout') {
        remember(null)
        resume(null)
        edit(null)
        setLid(null)
        setPage('Explore')
        clear()
      }
      if (data.op === 'publish') window.scrollTo(0, 0)
      if (data.op === 'profile' && explore) order('Recommended')
      return nextData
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
    version.current++
    update(value)
    if (value.user.needsName) {
      remember({ uid: value.user.id })
      modal('setup')
      return
    }
    remember(null)
    if (after?.save)
      await act({ op: 'save', on: true, eid: after.save }, after.target)
    else if (after?.page) navTo(after.page, true)
    else if (
      ['create', 'join'].includes(after?.target) &&
      (value.teams.some((t) => t.eid === eid) || !e || !open(e))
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
      if (page === 'My teams') return (t && !t.solo) || request(x)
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
      <header inert={!!(organizing && busy)}>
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
            {Object.entries(
              user ? { ...nav, Organize: ClipboardList } : nav,
            ).map(([name, Icon]) => (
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
        {organizing ? (
          <Organize
            key={user.id}
            {...{ d, lid, go, act, busy, edits, edit, refresh }}
            select={selectListing}
            err={panel ? '' : err}
            view={(id) => {
              navTo('Explore')
              event(id)
              go('details')
            }}
          />
        ) : (
          <>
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
                      <button
                        aria-label="Clear search"
                        onClick={() => search('')}
                      >
                        <X />
                      </button>
                    ) : (
                      <kbd>/</kbd>
                    )}
                  </div>
                  <button
                    className="btn secondary"
                    onClick={() => go('filters')}
                  >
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
                  ai={d.ai}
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
          </>
        )}
        <footer>
          Hustly · Dates in ICT (UTC+7).
          {d.demo && ' Demo workspace. Use fictional accounts and data only.'}
        </footer>
      </main>
      <D.Root
        open={!!panel}
        onOpenChange={(v) => {
          if (!v && !busy && panel !== 'setup') go('')
        }}
      >
        <D.Portal>
          <D.Overlay className="shade" />
          <D.Content key={panel} aria-describedby={undefined} className="modal">
            {panel !== 'setup' && (
              <D.Close aria-label="Close" className="close" disabled={!!busy}>
                <X size={19} />
              </D.Close>
            )}
            {panel === 'setup' && user && (
              <Setup
                user={user}
                busy={busy}
                signOut={() => act({ op: 'logout' }, '')}
                finish={async (name) => {
                  const next = await act(
                    { op: 'profile', name, tags: user.tags },
                    '',
                  )
                  if (next) await authenticated(next)
                }}
              />
            )}
            {['auth', 'signup'].includes(panel) && (
              <Auth
                challenge={challenge}
                remember={remember}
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
            {panel === 'brief' && (
              <NewCompetition act={act} busy={busy} select={selectListing} />
            )}
            {entry && e && (
              <Entry
                e={e}
                t={team(e)}
                d={d}
                viewEvents={
                  page === 'My events' ? null : () => navTo('My events')
                }
                {...{ go, act, busy, panel, save }}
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
                <p>{user.email ?? user.phone}</p>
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
