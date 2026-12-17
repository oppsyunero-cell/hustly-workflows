import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowUp,
  ArrowUpRight,
  Bookmark,
  CalendarDays,
  CircleUserRound,
  ClipboardList,
  FileCheck,
  ListRestart,
  MapPin,
  MousePointer2,
  Search,
  Send,
  UsersRound,
  X,
} from 'lucide-react'

// A small, recognizable cursor both in the launcher and at the actual control.
function Cursor() {
  return (
    <svg className="guide-cursor" aria-hidden="true" viewBox="0 0 40 40">
      <path
        d="M4 6Q3 2 7 4L35 20Q39 23 34 24L24 26 18 36Q15 40 13 35Z"
        fill="#c6fa79"
        stroke="#073e34"
        strokeLinejoin="round"
      />
      <g fill="#073e34" transform="rotate(-12 18 20)">
        <rect x="13" y="16" width="3.2" height="6.8" rx="1.6" />
        <rect x="20" y="16" width="3.2" height="6.8" rx="1.6" />
      </g>
    </svg>
  )
}

const solo = [CircleUserRound, 'Which events can I enter solo?']
const join = [UsersRound, 'How do I join a team?']
const host = [ClipboardList, 'How do I host a competition?']
const submit = [Send, 'How do I submit a project?']
const deadline = [CalendarDays, 'When does registration close?']
const publish = [FileCheck, 'How do I publish my listing?']
const register = [ClipboardList, 'How do I register?']
function suggestions(page, panel, event, listingStatus) {
  if (event?.external) return [register, deadline]
  if (panel === 'details')
    return [register, deadline, [UsersRound, 'How many people can enter?']]
  if (panel === 'filters')
    return [solo, [MapPin, 'How do I filter by location?']]
  if (panel === 'brief')
    return [[ClipboardList, 'What goes in my brief?'], publish]
  if (panel === 'submit')
    return [submit, [CalendarDays, 'When is my submission due?']]
  if (page === 'My events')
    return [submit, [CalendarDays, 'Where are my receipts?']]
  if (panel === 'join' || panel === 'create' || page === 'My teams')
    return [
      [UsersRound, 'Where is the invite code?'],
      [ClipboardList, 'How do I register a team?'],
    ]
  if (page === 'Organize') {
    if (listingStatus === 'published')
      return [
        [FileCheck, 'How do I screen submissions?'],
        [ClipboardList, 'Where are participant questions?'],
      ]
    return listingStatus
      ? [[Search, 'How do I compare rules?'], publish]
      : [host, publish]
  }
  if (page === 'Saved') return [[Bookmark, 'Does saving register me?'], join]
  return [solo, join, host]
}

// Resolve keys against the active surface only. No model text becomes a selector.
function targets(root) {
  const scope = root.closest('.modal') || document
  const available = new Map()
  const disabled = new Map()
  for (const node of scope.querySelectorAll('[data-guide]')) {
    const key = node.dataset.guide
    if (available.has(key) || !node.getClientRects().length) continue
    const control = node.querySelector('select') || node
    if (control.closest(':disabled, [aria-disabled="true" i], [inert]')) {
      disabled.set(key, node.dataset.guideReason ||
        `${key} is temporarily unavailable. Wait for the current action to finish and try again.`)
    } else {
      disabled.delete(key)
      available.set(key, node)
    }
  }
  return { available, disabled }
}

function disabledReason(disabled, message) {
  for (const [key, reason] of disabled) {
    if (key === 'Register team' && /\b(register|apply|sign up|registration (is )?disabled)\b/i.test(message)) return reason
    if (key === 'Screen with AI' && /screen|review submissions/i.test(message)) return reason
    if (message.toLowerCase().includes(key.toLowerCase())) return reason
  }
}

function Pointer({ point, dismiss }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const { node, from } = point
    const target = node.closest('h3')?.closest('article') || node
    const arrow = ref.current
    const place = () => {
      const rect = target.getBoundingClientRect()
      if (!target.isConnected || rect.bottom < 0 || rect.top > innerHeight)
        return dismiss(null)
      const x = Math.max(
        0,
        Math.min(innerWidth - 48, rect.right - Math.min(52, rect.width / 3)),
      )
      const y = Math.min(
        innerHeight - 46,
        rect.bottom - (target.tagName === 'ARTICLE' ? 28 : 9),
      )
      // Leave the registration notice below these actions unobstructed.
      const above =
        rect.top > 44 &&
        ['Create team', 'Join a team', 'Register solo'].includes(
          node.dataset.guide,
        )
      arrow.classList.toggle('guide-above', above)
      arrow.style.left = x + 'px'
      arrow.style.top = (above ? rect.top - 38 : y) + 'px'
    }
    target.scrollIntoView({
      block: 'center',
      inline: 'nearest',
      behavior: 'instant',
    })
    const focusTarget = node.querySelector('select') || node
    focusTarget.focus({ preventScroll: true })
    target.classList.add('guide-highlight')
    place()
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const to = arrow.getBoundingClientRect()
      arrow.animate(
        [
          {
            transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) rotate(24deg)`,
          },
          { transform: 'translate(0,0) rotate(0)' },
        ],
        { duration: 520, easing: 'cubic-bezier(.19,1,.22,1)' },
      )
    }
    const clear = () => dismiss(null)
    const timer = setTimeout(clear, 6500)
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    window.addEventListener('pointerdown', clear)
    window.addEventListener('keydown', clear)
    return () => {
      clearTimeout(timer)
      target.classList.remove('guide-highlight')
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
      window.removeEventListener('pointerdown', clear)
      window.removeEventListener('keydown', clear)
    }
  }, [point, dismiss])
  return (
    <span className="guide-pointer" ref={ref}>
      <Cursor />
    </span>
  )
}

export function Guide({
  api,
  chat,
  setChat,
  page,
  panel,
  lid,
  ai,
  event,
  listingStatus,
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const [point, setPoint] = useState(null)
  const root = useRef(null)
  const launcher = useRef(null)
  const input = useRef(null)
  const log = useRef(null)
  const request = useRef(null)
  const view = [page, panel, event?.id, lid].join('/')
  const latest = chat.at(-1)
  const freshView = latest && latest.view !== view

  function close() {
    setOpen(false)
    requestAnimationFrame(() =>
      launcher.current?.focus({ preventScroll: true }),
    )
  }
  // A short viewport can put the floating button directly over Search and Filters.
  useLayoutEffect(() => {
    if (panel || page !== 'Explore') return
    const actions = document.querySelector('main > .toolbar .actions')
    const button = launcher.current
    const place = () => {
      const { top, bottom } = actions.getBoundingClientRect()
      const overlaps = top < innerHeight && bottom > innerHeight - 80
      button.toggleAttribute('data-above-toolbar', overlaps)
      button.style.bottom = overlaps ? innerHeight - top + 7 + 'px' : ''
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place)
      button.removeAttribute('data-above-toolbar')
      button.style.bottom = ''
    }
  }, [page, panel])
  useLayoutEffect(() => {
    setPending('')
    setPoint(null)
    setOpen(false)
    setError('')
    return () => {
      request.current?.abort()
      request.current = null
    }
  }, [view])
  useEffect(() => {
    if (!open) return
    input.current.focus({ preventScroll: true })
    const outside = (e) => {
      if (!root.current.contains(e.target)) setOpen(false)
    }
    const escape = (e) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  useLayoutEffect(() => {
    if (open) log.current.scrollTop = log.current.scrollHeight
  }, [open, chat, pending, error])

  function reset() {
    request.current?.abort()
    request.current = null
    setChat([])
    setDraft('')
    setPending('')
    setError('')
    input.current.focus()
  }
  async function ask(text) {
    const message = text.trim()
    if (!message || pending) return
    setError('')
    setDraft('')
    input.current.focus()
    const { available, disabled } = targets(root.current)
    const reason = disabledReason(disabled, message)
    if (reason) {
      setChat([...chat, { question: message, answer: reason, view }])
      return
    }
    const controller = new AbortController()
    request.current = controller
    setPending(message)
    try {
      const result = await api(
        {
          op: 'chat',
          message,
          page,
          panel,
          eid: event?.id,
          controls: [...available.keys()].slice(0, 60),
          history: chat
            .slice(-4)
            .map(({ question, answer }) => ({ question, answer })),
        },
        controller.signal,
      )
      if (request.current !== controller) return
      const blocked = targets(root.current).disabled.get(result.target)
      setChat([...chat, { question: message, view, ...(blocked ? { answer: blocked } : result) }])
    } catch (e) {
      if (request.current !== controller) return
      setError(
        e instanceof TypeError
          ? 'Couldn’t connect. Check your connection and try again.'
          : e.message,
      )
      setDraft(message)
    } finally {
      if (request.current === controller) {
        request.current = null
        setPending('')
      }
    }
  }
  function pointTo(e) {
    const { available, disabled } = targets(root.current)
    const node = available.get(latest.target)
    if (!node) {
      setError(disabled.get(latest.target) || 'That control is no longer here. Ask again about this page.')
      return
    }
    setOpen(false)
    setPoint({ node, from: e.currentTarget.getBoundingClientRect() })
  }

  return (
    <div className={'guide guide-' + (panel || 'page')} ref={root}>
      <button
        className="guide-launch"
        type="button"
        ref={launcher}
        aria-expanded={open}
        aria-controls={open ? 'guide-chat' : undefined}
        onClick={() => {
          setPoint(null)
          setOpen(true)
        }}
      >
        <Cursor />
        {point ? 'Back to chat' : 'Ask Hustly'}
      </button>
      {point && <Pointer point={point} dismiss={setPoint} />}
      {open && (
        <section
          className="guide-chat"
          id="guide-chat"
          aria-label="Hustly guide"
        >
          <div className="guide-head">
            <Cursor />
            <div className="guide-title">
              <strong>Hustly guide</strong>
              <span>
                {ai === 'simulated' ? 'Simulated AI' : 'AI assistant'} ·{' '}
                {event?.title || page}
              </span>
            </div>
            {(chat.length > 0 || pending || error) && (
              <button
                type="button"
                aria-label="New chat"
                title="New chat"
                onClick={reset}
              >
                <ListRestart />
              </button>
            )}
            <button
              type="button"
              aria-label="Close chat"
              title="Close chat"
              onClick={close}
            >
              <X />
            </button>
          </div>
          <div
            className="guide-log"
            ref={log}
            role="log"
            aria-label="Chat history"
          >
            {chat.map(
              ({ question, answer, target, label, simulated, view: context }, i) => (
                <div className="guide-turn" key={i}>
                  <div className="guide-question">{question}</div>
                  <div className="guide-answer">
                    {simulated && ai !== 'simulated' && <strong>Simulated AI · </strong>}
                    {answer}
                  </div>
                  {target &&
                    i === chat.length - 1 &&
                    !pending &&
                    context === view && (
                      <button
                        type="button"
                        className="guide-show"
                        onClick={pointTo}
                      >
                        <MousePointer2 /> Show me <span>· {label}</span>
                      </button>
                    )}
                </div>
              ),
            )}
            {(!chat.length || freshView) && !pending && !error && (
              <div className="guide-start">
                {!freshView && (
                  <>
                    <h3>How can I help?</h3>
                    <p>
                      Ask me about a competition or let me point you to the next
                      step.
                    </p>
                  </>
                )}
                <div className="guide-suggestions">
                  {suggestions(page, panel, event, listingStatus).map(
                    ([Icon, text]) => (
                      <button
                        type="button"
                        key={text}
                        onClick={() => ask(text)}
                      >
                        <Icon />
                        {text}
                        <ArrowUpRight />
                      </button>
                    ),
                  )}
                </div>
              </div>
            )}
            {pending && (
              <div className="guide-turn">
                <div className="guide-question">{pending}</div>
                <div role="status">Thinking…</div>
              </div>
            )}
            {error && (
              <div className="error" role="alert">
                {error}
              </div>
            )}
          </div>
          <form
            className="guide-compose"
            onSubmit={(e) => {
              e.preventDefault()
              ask(draft)
            }}
          >
            <textarea
              ref={input}
              maxLength={600}
              rows={1}
              value={draft}
              readOnly={!!pending}
              aria-label="Message Hustly"
              placeholder="Ask Hustly…"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault()
                  ask(draft)
                }
              }}
            />
            <button
              type="submit"
              disabled={!!pending || !draft.trim()}
              aria-label="Send message"
            >
              <ArrowUp />
            </button>
          </form>
        </section>
      )}
    </div>
  )
}
