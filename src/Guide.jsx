import { estimate } from '../contest-metrics.js'
import { nextSteps } from '../guide-steps.js'
import { Recruiting } from './Recruiting.jsx'
import {
  recruitReply,
  advanceRecruit,
  recruitable,
  shortlistReply,
} from '../recruiting-guide.js'
import { TeamConversation } from './Teaming.jsx'
import { advancePairing, startPairing } from '../teaming.js'
import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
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
        fill="currentColor"
        stroke="var(--ink)"
        strokeLinejoin="round"
      />
      <g fill="var(--cursor-detail, var(--ink))" transform="rotate(-12 18 20)">
        <rect x="13" y="16" width="3.2" height="6.8" rx="1.6" />
        <rect x="20" y="16" width="3.2" height="6.8" rx="1.6" />
      </g>
    </svg>
  )
}

const solo = [CircleUserRound, 'Which events can I enter solo?']
const join = [UsersRound, 'How do I join a team?']
const findTeam = [UsersRound, 'Find new teammates']
const host = [ClipboardList, 'How do I host a competition?']
const submit = [Send, 'How do I submit a project?']
const deadline = [CalendarDays, 'When does registration close?']
const publish = [FileCheck, 'How do I publish my listing?']
const register = [ClipboardList, 'How do I register?']
function suggestions(page, panel, event, listingStatus, canRecruit) {
  const recruit = [UsersRound, 'Find members for my team']
  if (canRecruit && panel === 'details')
    return [recruit, [UsersRound, 'How do I invite friends?'], register]
  if (event?.external) return [register, deadline]
  if (panel === 'details')
    return [
      register,
      deadline,
      event?.max > 1 ? findTeam : [UsersRound, 'How many people can enter?'],
    ]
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
      canRecruit ? recruit : findTeam,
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
  return [solo, canRecruit ? recruit : join, host]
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
      disabled.set(
        key,
        node.dataset.guideReason ||
          `${key} is temporarily unavailable. Wait for the current action to finish and try again.`,
      )
    } else {
      disabled.delete(key)
      available.set(key, node)
    }
  }
  return { available, disabled }
}

function disabledReason(disabled, message) {
  for (const [key, reason] of disabled) {
    if (
      key === 'Register team' &&
      /\b(register|apply|sign up|registration (is )?disabled)\b/i.test(message)
    )
      return reason
    if (key === 'Screen with AI' && /screen|review submissions/i.test(message))
      return reason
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
      arrow.style.left = (above ? rect.right - 29 : x) + 'px'
      arrow.style.top = (above ? rect.top - 21 : y) + 'px'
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

// Render only local listing data. A provider can rank IDs, never supply links or HTML.
export function summary(event) {
  const sentence = event.about.split(/(?<=[.!?])\s/)[0]
  return sentence.length > 100
    ? sentence.slice(0, 97).replace(/\s+\S*$/, '') + '…'
    : sentence
}

function Choices({
  items,
  art,
  select,
  compare,
  more,
  annotations,
  evidence,
  picks,
}) {
  if (!items.length) return <p>These listings are no longer available.</p>
  if (!select) return <p>{items.map((item) => item.title).join(' · ')}</p>
  return (
    <div className="guide-choices">
      {items.map((item) => {
        const index = picks.indexOf(item.id)
        const field = evidence && estimate(item)
        return (
          <button
            key={item.id}
            type="button"
            className="guide-choice"
            aria-label={'View ' + item.title}
            onClick={(ev) =>
              select(item, ev.currentTarget.getBoundingClientRect())
            }
          >
            <img alt="" src={art(item)} />
            <span>
              <strong>{item.title}</strong>
              {annotations?.[index] && <small>{annotations[index]}</small>}
              <span>{evidence?.[index] || summary(item)}</span>
              <small>
                {field ? field.level + ' difficulty (est.)' : item.location} ·{' '}
                {field
                  ? item.location
                  : item.max === 1
                    ? 'Solo'
                    : item.min === 1
                      ? 'Solo or team'
                      : item.min + '–' + item.max + ' people'}
              </small>
            </span>
            <ArrowUpRight />
          </button>
        )
      })}
      {(compare || more) && (
        <div className="guide-actions">
          {compare && (
            <button
              type="button"
              className="guide-show"
              onClick={() => compare(items.map((e) => e.id))}
            >
              <Search /> View {items.length} in Explore
            </button>
          )}
          {more && (
            <button type="button" className="link" onClick={more}>
              Show more
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function nextStep(root) {
  const { available } = targets(root)
  const step = nextSteps.find(([key]) => available.has(key))
  if (!step) return null
  const [key, text] = step
  const node = available.get(key)
  return {
    key,
    text,
    node,
    label: node.tagName === 'INPUT' ? key : node.textContent.trim() || key,
  }
}

export function Guide({
  events,
  art,
  openPick,
  showPicks,
  guidePoint,
  teamGuide,
  chosen,
  chooseTeam,
  busy,
  onInvite,
  data,
  shortlist,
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
  const pairing = latest?.view === view ? latest.pairing : null
  const canRecruit = !!recruitable(data, event?.id).length
  function start(mode, tid, selected = event, resetNeeds = false) {
    request.current?.abort()
    request.current = null
    setPending('')
    setPoint(null)
    setError('')
    setChat([
      ...chat,
      {
        question: {
          list: 'List my team for join requests',
          find: 'Find new teammates',
          discover: 'Get invitations from captains',
          recruit: resetNeeds
            ? 'Edit my team’s needs'
            : 'Find members for my team',
        }[mode],
        ...(mode === 'recruit'
          ? recruitReply(
              '',
              data,
              selected?.id,
              tid,
              targets(root.current).available,
              resetNeeds,
            )
          : startPairing(selected, mode, tid)),
        view,
        privateTurn: true,
      },
    ])
    setOpen(true)
  }
  useImperativeHandle(teamGuide, () => ({ start }))
  const [step, setStep] = useState(null)
  const search = chat.findLast((turn) => turn.search)?.search
  const browsing = !panel || panel === 'filters' || panel === 'details'
  const followUp =
    latest && (latest.view !== view || latest.search) && event && step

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
    if (!actions) return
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
  }, [page, panel, shortlist])
  useLayoutEffect(() => {
    setPending('')
    setPoint(null)
    setOpen(false)
    setError('')
    return () => {
      request.current?.abort()
      request.current = null
    }
  }, [view, shortlist])
  useEffect(() => {
    const intent = guidePoint.current
    if (
      !intent ||
      panel !== (intent.panel || 'details') ||
      intent.id !== event?.id
    )
      return
    guidePoint.current = null
    const action = nextStep(root.current)
    if (action)
      setPoint({
        node: action.node,
        from: intent.from || launcher.current.getBoundingClientRect(),
      })
  }, [view, shortlist, chosen])
  useEffect(() => {
    if (!open) return
    setStep(event && nextStep(root.current))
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
    if (!open) return
    const box = log.current
    const choices = box.querySelector('.guide-turn:last-child .guide-choices')
    // Fit the action row too. For an unusually tall result, start at its first card.
    const answer = choices?.previousElementSibling
    if (
      answer &&
      choices.offsetHeight + answer.offsetHeight + 36 > box.clientHeight
    ) {
      box.scrollTop +=
        answer.getBoundingClientRect().top -
        box.getBoundingClientRect().top -
        10
    } else box.scrollTop = box.scrollHeight
    choices
      ?.querySelector('[data-selected]')
      ?.scrollIntoView({ block: 'nearest' })
  }, [open, chat, pending, error, followUp])

  function reset() {
    request.current?.abort()
    request.current = null
    setChat([])
    setDraft('')
    setPending('')
    setError('')
    input.current.focus()
  }
  async function invite(candidate) {
    if (busy || !pairing?.matches.includes(candidate)) return
    setError('')
    const snapshot = await onInvite({
      tid: pairing.tid,
      eid: pairing.eid,
      candidate,
    })
    if (!snapshot)
      setError(
        'The invitation couldn’t be sent. Review the roster and try again.',
      )
  }

  async function ask(text, displayText) {
    const message = text.trim()
    if (!message || pending) return
    setError('')
    setDraft('')
    input.current.focus()
    const { available, disabled } = targets(root.current)
    if (pairing?.mode === 'recruit') {
      const reply =
        pairing.stage === 'ready'
          ? shortlistReply(pairing, message, data, available)
          : advanceRecruit(pairing, message, data, available)
      if (reply) {
        setChat([
          ...chat,
          {
            question: displayText || message,
            ...reply,
            view,
            privateTurn: true,
          },
        ])
        return
      }
    }
    if (pairing && pairing.stage !== 'ready') {
      const selected = events.find((item) => item.id === pairing.eid)
      const next = advancePairing(pairing, message, selected, available)
      const reply = next.recruit
        ? recruitReply(message, data, next.eid, undefined, available)
        : next
      setChat([
        ...chat,
        { question: message, ...reply, view, privateTurn: true },
      ])
      return
    }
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
          search,
          controls: [...available.keys()].slice(0, 60),
          history: chat
            .filter((turn) => !turn.pairing && !turn.privateTurn)
            .slice(-4)
            .map(({ question, answer }) => ({ question, answer })),
        },
        controller.signal,
      )
      if (request.current !== controller) return
      const captainContext =
        canRecruit &&
        event &&
        result.pairing?.mode === 'find' &&
        /\b(?:need|looking for|find|want) (?:a |new |more )*teammates?\b/i.test(
          message,
        )
      const turn =
        result.recruit || captainContext
          ? recruitReply(
              message,
              data,
              result.eid || event?.id,
              undefined,
              available,
            )
          : result
      const blocked = targets(root.current).disabled.get(turn.target)
      setChat([
        ...chat,
        {
          question: message,
          view,
          ...(blocked ? { answer: blocked } : turn),
          privateTurn: result.privateTurn || /\b[a-f0-9]{12}\b/i.test(message),
        },
      ])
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
  function pointTo(e, key = latest.target) {
    const { available, disabled } = targets(root.current)
    const node = available.get(key)
    if (!node) {
      setError(
        disabled.get(key) ||
          'That control is no longer here. Ask again about this page.',
      )
      return
    }
    setOpen(false)
    setPoint({ node, from: e.currentTarget.getBoundingClientRect() })
  }

  function select(item, from) {
    setOpen(false)
    if (panel === 'details' && event?.id === item.id) {
      const action = nextStep(root.current)
      if (action) setPoint({ node: action.node, from })
    } else openPick(item, from)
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
              (
                {
                  question,
                  answer,
                  target,
                  label,
                  simulated,
                  view: context,
                  search: results,
                  hasMore,
                  annotations,
                  evidence,
                },
                i,
              ) => (
                <div className="guide-turn" key={i}>
                  <div className="guide-question">{question}</div>
                  <div className="guide-answer">
                    {simulated && ai !== 'simulated' && (
                      <strong>Simulated AI · </strong>
                    )}
                    {answer}
                  </div>
                  {results?.picks.length > 0 && (
                    <Choices
                      items={results.picks
                        .map((id) => events.find((e) => e.id === id))
                        .filter(Boolean)}
                      annotations={annotations}
                      picks={results.picks}
                      evidence={evidence}
                      art={art}
                      select={browsing ? select : null}
                      compare={
                        i === chat.length - 1 &&
                        !pending &&
                        !panel &&
                        shortlist?.join() !== results.picks.join() &&
                        results.picks.length > 1
                          ? showPicks
                          : null
                      }
                      more={
                        i === chat.length - 1 && !pending && !panel && hasMore
                          ? () => ask('Show more')
                          : null
                      }
                    />
                  )}
                  {pairing?.mode === 'recruit' &&
                    i === chat.length - 1 &&
                    !pending && (
                      <Recruiting
                        state={pairing}
                        data={data}
                        ask={ask}
                        busy={busy}
                        invite={invite}
                        restart={() =>
                          start(
                            'recruit',
                            pairing.tid,
                            events.find((e) => e.id === pairing.eid),
                            true,
                          )
                        }
                        manage={(item, e) => {
                          if (panel === 'details' && event?.id === item.id) {
                            const key = [
                              'Simulate acceptance',
                              'Cancel invitation',
                            ].find((k) =>
                              targets(root.current).available.has(k),
                            )
                            if (key) return pointTo(e, key)
                          }
                          select(item, e.currentTarget.getBoundingClientRect())
                        }}
                      />
                    )}
                  {pairing &&
                    pairing.mode !== 'recruit' &&
                    i === chat.length - 1 &&
                    !pending && (
                      <TeamConversation
                        state={pairing}
                        data={data}
                        ask={ask}
                        restart={() =>
                          start(
                            pairing.mode,
                            pairing.tid,
                            events.find((e) => e.id === pairing.eid),
                          )
                        }
                        choose={(team, prefs, e) => {
                          setOpen(false)
                          chooseTeam(
                            team,
                            prefs,
                            e.currentTarget.getBoundingClientRect(),
                            pairing.mode,
                            pairing.eid,
                          )
                        }}
                      />
                    )}
                  {!pairing &&
                    target &&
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
            {followUp && !pending && !error && (
              <div className="guide-turn">
                <div className="guide-answer">
                  <strong>{event.title}</strong> · {step.text}
                </div>
                <button
                  type="button"
                  className="guide-show"
                  onClick={(e) => pointTo(e, step.key)}
                >
                  <MousePointer2 /> Show me <span>· {step.label}</span>
                </button>
              </div>
            )}
            {!chat.length && !pending && !error && (
              <div className="guide-start">
                <h3>How can I help?</h3>
                <p>
                  Ask me about a competition or let me point you to the next
                  step.
                </p>
                <div className="guide-suggestions">
                  {suggestions(
                    page,
                    panel,
                    event,
                    listingStatus,
                    canRecruit,
                  ).map(([Icon, text]) => (
                    <button type="button" key={text} onClick={() => ask(text)}>
                      <Icon />
                      {text}
                      <ArrowUpRight />
                    </button>
                  ))}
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
