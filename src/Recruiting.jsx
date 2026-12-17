import { Check, UserPlus, ArrowUpRight } from 'lucide-react'
import { recruitOptions, recruitable } from '../recruiting-guide.js'

export function Recruiting({
  state,
  data,
  ask,
  restart,
  invite,
  busy,
  manage,
}) {
  if (state.stage === 'captain')
    return (
      <div className="team-options">
        {recruitable(data, state.eid).map((team, index) => (
          <button
            type="button"
            key={team.id}
            onClick={() => ask(String(index + 1), team.name)}
          >
            {team.name} · {data.events.find((e) => e.id === team.eid).title}
          </button>
        ))}
      </div>
    )
  if (state.stage !== 'ready')
    return (
      <div className="team-options">
        {recruitOptions(state.stage).map((option) => (
          <button type="button" key={option} onClick={() => ask(option)}>
            {option}
          </button>
        ))}
        <button
          type="button"
          className="team-skip"
          onClick={() => ask('Invite my friends instead')}
        >
          Invite someone I know
        </button>
      </div>
    )
  const team = recruitable(data, state.eid).find((t) => t.id === state.tid)
  if (!team) return <p>This roster is no longer open to invitations.</p>
  const event = data.events.find((e) => e.id === team.eid)
  const pending = team.invites
  return (
    <div className="guide-choices recruit-results">
      <div className="recruit-criteria">
        <span>
          {[state.need, state.time, state.style]
            .filter((v) => v !== 'Flexible')
            .join(' · ') || 'Open to all profiles'}
        </span>
        <button type="button" className="link" onClick={restart}>
          Edit needs
        </button>
      </div>
      {state.matches.map((id) => {
        const sent = pending.find((p) => p.id === id)
        const person = data.candidates.find(
          (p) => p.id === id && p.eid === team.eid,
        )
        if (sent)
          return (
            <div className="recruit-sent" key={id} role="status">
              <Check size={16} /> <strong>{sent.name}</strong> · Invitation
              pending
            </div>
          )
        if (!person) return <p key={id}>This person is no longer available.</p>
        const { name, role, time, style, simulated, bio } = person
        return (
          <div
            className="recruit-person"
            data-selected={state.focus === id || undefined}
            key={id}
          >
            <div className="recruit-identity">
              <span className="recruit-initial" aria-hidden="true">
                {name.trim()[0]}
              </span>
              <strong>
                {name}
                {simulated && <small>Demo</small>}
              </strong>
              <button
                type="button"
                aria-label={'Invite ' + name + ' to ' + team.name}
                disabled={busy}
                onClick={() => invite(id)}
              >
                <UserPlus size={15} /> Invite
              </button>
            </div>
            <div className="recruit-fit">
              {[role, time, style].map((v, i) => (
                <span
                  key={i}
                  className={
                    v !== 'Flexible' &&
                    v === [state.need, state.time, state.style][i]
                      ? 'matches'
                      : ''
                  }
                >
                  {v}
                </span>
              ))}
            </div>
            <p>{bio}</p>
          </div>
        )
      })}
      {pending.length > 0 && (
        <button
          type="button"
          className="guide-show"
          onClick={(e) => manage(event, e)}
        >
          Manage invitations ({pending.length}) <ArrowUpRight />
        </button>
      )}
    </div>
  )
}
