import { ArrowUpRight, UsersRound } from 'lucide-react'
import { pairingOptions, profileOf, rankTeams } from '../teaming.js'

export function Preferences({ value }) {
  return (
    <div className="team-prefs">
      <span>
        Role <b>{value.role}</b>
      </span>
      <span>
        Schedule <b>{value.time}</b>
      </span>
      <span>
        Looking for <b>{value.want}</b>
      </span>
    </div>
  )
}

function People({ info }) {
  if (!info) return <UsersRound size={19} />
  return (
    <span className="team-faces" aria-hidden="true">
      {info.people.slice(0, 2).map((person) => (
        <span key={person.name}>{person.name[0]}</span>
      ))}
    </span>
  )
}

export function TeamConversation({ state, data, ask, choose, restart }) {
  if (state.stage !== 'ready')
    return (
      <div className="team-options">
        {pairingOptions(state.stage).map((label) => (
          <button type="button" key={label} onClick={() => ask(label)}>
            {label}
          </button>
        ))}
        {state.stage !== 'intent' && (
          <button
            type="button"
            className="team-skip"
            onClick={() => ask('Team up with friends')}
          >
            I already know my teammates
          </button>
        )}
      </div>
    )
  const prefs = profileOf(state)
  if (state.mode === 'list' || state.mode === 'discover')
    return (
      <>
        <Preferences value={prefs} />
        <button
          type="button"
          className="guide-show"
          onClick={(e) => choose(null, prefs, e)}
        >
          Use these preferences <ArrowUpRight />
        </button>
        <button type="button" className="link" onClick={restart}>
          Change preferences
        </button>
      </>
    )
  const matches = rankTeams(
    state,
    data.pool.filter((t) => !data.invitations.some((i) => i.tid === t.id)),
    data.events,
    data.teams,
    data.pending,
  )
  return (
    <div className="guide-choices team-choices">
      {matches.map((team) => (
        <button
          type="button"
          className="guide-choice"
          key={team.id}
          aria-label={'Review ' + team.name}
          onClick={(e) => choose(team, prefs, e)}
        >
          <People info={team.info} />
          <span>
            <strong>{team.name}</strong>
            <span>
              {team.event.title} · {team.size}/{team.event.max} members
              {team.simulated && ' · Demo'}
            </span>
            <small>
              {team.reasons.join(' · ') || 'Open spot · Check availability'}
            </small>
          </span>
          <ArrowUpRight />
        </button>
      ))}
      {!matches.length && (
        <span>
          No open teams left here. Check pending requests in My teams or start a
          team.
        </span>
      )}
      <button type="button" className="link" onClick={restart}>
        Change preferences
      </button>
    </div>
  )
}

export function OpenTeams({
  pool,
  event,
  pending,
  chosen,
  start,
  act,
  busy,
  create,
}) {
  if (!pool.length)
    return (
      <div className="note mt-3">
        No open teams yet.{' '}
        <button className="link" onClick={create}>
          Start a team
        </button>
      </div>
    )
  return (
    <section className="team-list">
      {!chosen && (
        <button
          type="button"
          className="btn secondary"
          onClick={() => start('find')}
        >
          <UsersRound size={18} /> Find teammates with the guide
        </button>
      )}
      {pool.map((t) => {
        const info = t.info
        const selected = chosen?.tid === t.id
        const requested = pending.some((p) => p.id === t.id)
        return (
          <div key={t.id} className="team-item">
            <div className="team-heading">
              <People info={info} />
              <strong>{t.name}</strong>
              <small>
                {t.simulated && 'Demo · '}
                {t.size}/{event.max}
              </small>
            </div>
            {info && (
              <>
                <p>
                  {info.people
                    .map((p) => p.name + ' (' + p.role + ')')
                    .join(' · ')}
                </p>
                <p>
                  {[
                    info.time,
                    info.style,
                    info.need &&
                      info.need !== 'Flexible' &&
                      'Needs ' + info.need.toLowerCase(),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </>
            )}
            {requested ? (
              <button
                type="button"
                className="link"
                disabled={busy}
                onClick={act('cancel', { tid: t.id })}
              >
                Cancel request
              </button>
            ) : selected ? (
              <>
                <strong className="mt-2 text-accent">Your preferences</strong>
                <Preferences value={chosen.preferences} />
                <p>
                  {t.simulated
                    ? 'This is a demo. You can simulate approval after sending your request.'
                    : 'Your display name and these choices will go to the captain.'}
                </p>
                <button
                  type="button"
                  className="btn"
                  data-guide="Request to join"
                  disabled={busy}
                  onClick={act('request', {
                    tid: t.id,
                    preferences: chosen.preferences,
                  })}
                >
                  Request to join
                </button>
              </>
            ) : (
              <button
                type="button"
                className="link"
                disabled={busy}
                onClick={() => start('find', t.id)}
              >
                Check fit <ArrowUpRight size={16} />
              </button>
            )}
          </div>
        )
      })}
    </section>
  )
}
