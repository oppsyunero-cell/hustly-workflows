import { ArrowUpRight, Mail, UserRoundSearch } from 'lucide-react'
import { Preferences } from './Teaming.jsx'

export function Recruit({ team, start, busy, act }) {
  return (
    <section aria-label="Recruit teammates" className="invite-section">
      <button
        className="btn secondary"
        disabled={busy}
        data-guide="Find members"
        onClick={() => start('recruit', team.id)}
      >
        <UserRoundSearch /> Find members
      </button>
      {team.invites.length === 0 ? (
        <p>Tell the guide who you need and choose whom to invite.</p>
      ) : (
        <>
          <strong>Pending invitations · {team.invites.length}</strong>
          {team.invites.map(({ id, name, simulated }) => (
            <div key={id} className="invite-row" role="group" aria-label={name}>
              <span>
                {name}
                {simulated && ' · Demo'}
              </span>
              <div className="invite-actions">
                {simulated && (
                  <button
                    className="link"
                    data-guide="Simulate acceptance"
                    disabled={busy}
                    onClick={act('simulateInvite', {
                      tid: team.id,
                      candidate: id,
                    })}
                  >
                    Simulate acceptance
                  </button>
                )}
                <button
                  className="link"
                  data-guide="Cancel invitation"
                  disabled={busy}
                  onClick={act('cancelInvite', { tid: team.id, candidate: id })}
                >
                  Cancel invitation
                </button>
              </div>
            </div>
          ))}
          <p>
            Open spots go to the first people who join. Registering closes all
            invitations.
          </p>
        </>
      )}
    </section>
  )
}

export function Invitations({ invitations, events, show, busy, act }) {
  if (!invitations.length) return null
  return (
    <section aria-label="Team invitations" className="invite-section">
      <h3>
        <Mail size={19} /> Team invitations
      </h3>
      {invitations.map(({ tid, eid, name, captain, size }) => {
        const event = events.find((item) => item.id === eid)
        return (
          <div className="invite-row" key={tid} role="group" aria-label={name}>
            <div>
              <strong>{name}</strong> · {size}/{event.max} members
              <p>Invited by {captain}, captain</p>
              {show && (
                <button className="link" onClick={() => show(event)}>
                  {event.title} <ArrowUpRight />
                </button>
              )}
            </div>
            <div className="invite-actions">
              <button
                className="btn"
                data-guide="Accept invitation"
                disabled={busy}
                onClick={() => act({ op: 'acceptInvite', eid, tid })}
              >
                Accept invitation
              </button>
              <button
                className="link"
                data-guide="Decline invitation"
                disabled={busy}
                onClick={() => act({ op: 'declineInvite', eid, tid })}
              >
                Decline
              </button>
            </div>
          </div>
        )
      })}
      <p>Joining clears other invitations and requests for that competition.</p>
    </section>
  )
}

export function Discoverability({
  event,
  profile,
  chosen,
  setChosen,
  show,
  start,
  busy,
  act,
}) {
  const preferences = chosen?.discover ? chosen.preferences : null
  const toggle = async (on) => {
    const result = await act({
      op: 'discover',
      eid: event.id,
      on,
      preferences: on ? preferences : undefined,
    })
    if (result && setChosen) setChosen(null)
  }
  return (
    <section aria-label="Invitation preferences" className="invite-section">
      {show ? (
        <button className="link" onClick={() => show(event)}>
          {event.title} <ArrowUpRight />
        </button>
      ) : (
        <h3>{profile ? 'Open to invitations' : 'Want teams to invite you?'}</h3>
      )}
      {preferences || !profile ? (
        <>
          <p>
            Share your display name and preferences with captains for this event
            until you join a team or registration closes. Your contact details
            stay private.
          </p>
          {preferences && (
            <>
              <Preferences value={preferences} />
              <button
                className="btn"
                disabled={busy}
                data-guide="Enable invitations"
                onClick={() => toggle(true)}
              >
                {profile ? 'Save preferences' : 'Enable invitations'}
              </button>
            </>
          )}
          <button
            className="link"
            disabled={busy}
            data-guide="Get invitations"
            onClick={() => start('discover')}
          >
            {preferences ? 'Change preferences' : 'Get invitations'}{' '}
            <ArrowUpRight />
          </button>
        </>
      ) : (
        <>
          <Preferences value={profile} />
          <p>
            Stopping invitations hides your profile and clears pending
            invitations for this event.
          </p>
          <div className="invite-actions">
            {start && (
              <button
                className="link"
                disabled={busy}
                onClick={() => start('discover')}
              >
                Change preferences
              </button>
            )}
            <button
              className="link"
              disabled={busy}
              data-guide="Stop invitations"
              onClick={() => toggle(false)}
            >
              Stop invitations
            </button>
          </div>
        </>
      )}
    </section>
  )
}
