# HACK@HUSTLY 2026 · AI Organizer Assistant

Direction: **Enhance**, organizer (BTC) side. Deadline: 19/12/2026 23:59 (VN time).

## The idea in one line
An organizer pastes a rough competition brief. AI turns it into a complete, checked listing
(rounds, rubric, FAQ, and a list of contradictions or missing facts), answers participants'
questions from that listing, and pre-screens submissions against the rubric. Without AI, none of these three steps can happen.

## Main flow (must be clickable end to end)
1. Organizer signs in → **Organize** tab → **New competition** → pastes brief → **Draft with AI**.
2. AI draft appears as an editable form. **Issues** panel lists what AI found
   (e.g. "deadline 19/07 is before kickoff", "judging weights sum to 90%", "team size not stated").
   The organizer edits fields, or types an instruction ("make teams 2–4, add a mentor round") → **Revise with AI**.
   Paste official rules → **Compare rules** → review **Listing says** and **Rules say** with the quoted clause in **Issues**.
   **Use rules value** edits a supported field and **Dismiss** removes a finding. **Save** persists these choices.
   Unlimited teams require manual review because the editor supports 1–10 members.
3. **Publish** → the listing appears in Explore for students. Server blocks publishing while hard checks fail.
4. Students open the listing → **Ask a question** → AI cites the listing or saved rules. Unsupported questions go to the organizer.
   Organizer answers escalated questions; may tick "add to FAQ".
5. Students register and submit (link + short pitch). For the demo, the organizer can click **Add sample submissions**.
6. Organizer → **Screen with AI** → ranked table: per-criterion score 1–5 with reasons, weighted total, flags
   (e.g. prompt-injection attempt, off-topic, missing demo). Organizer can override a score.

## Ownership (two agents, separate files, no overlap)
| Area | Owner | Files |
|---|---|---|
| Server, AI calls, data, tests | Claude | `server.js`, `organizer.js`, `test/organizer.test.js`, `package.json` |
| Organizer & student screens | Codex | `src/app.jsx`, `src/style.css` (then `npm run build`) |
| Review | Each reviews the other's diff, read-only, reports findings | — |

Neither agent commits or pushes during the build. Claude commits once both parts pass review.

## API contract (POST /api, JSON, signed-in user; every response is the full snapshot)

### Snapshot additions
At startup, `AI_MODE=simulated` forces offline simulation. Otherwise `OPENAI_API_KEY`
takes priority over `ANTHROPIC_API_KEY` or `ANTHROPIC_AUTH_TOKEN`. Without credentials,
the assistant runs in simulation. API errors never trigger a provider switch.

```js
{
  ai: 'live' | 'simulated',          // UI shows a small "Simulated AI" badge in simulation
  aiProvider: 'openai' | 'anthropic' | 'simulated',
  events: [ ...existing,             // published organizer listings are appended, shape below
    { id: 'L12', title, host, type, location, min, max, closes, round, prize, currency, about,
      art: 'orbit',                  // file name in public/ without .webp; UI should prefer e.art when present
      org: true,                     // organizer-created; submissions need a pitch
      details: { eligibility: [str], timeline: [{label, date, detail}], judging: [{criterion, weight, description}], faq: [{q, a, qid?: number}] } } ],
  listings: [                        // only the signed-in user's own listings, newest first
    { id: 12, eid: 'L12' | null, status: 'draft' | 'published', brief, updated,
      draft: Draft,                  // see below
      checks: [{ field, message }],  // server hard checks; publish is blocked while non-empty
      entries: [{ tid, team, members: [name], link, pitch, submitted, sample: bool,
                  review: null | { scores: [{criterion, score, reason}], total: null | number, summary, flags: [str], override: null | number } }],
      screened: null | timestamp,
      questions: [{ id, uid, name, q, a, by: 'ai' | 'organizer' | null, source_field, quote, escalated: bool, at }] } ],
  asked: [{ id, eid, q, a, by, source_field, quote, escalated, at }] // the signed-in user's own questions
}
```

### Draft (AI output, also what the organizer edits)
```js
{ title, host, type,                 // type ∈ existing categories: Hackathon, Case competition, Pitch / Startup, Design, …
  location, min, max, prize,         // numeric prize in the specified currency
  currency: 'VND' | 'USD',           // from the brief, defaults to VND. Existing catalog events use USD.
  registration_deadline, submission_deadline,   // 'YYYY-MM-DD'
  summary,                           // ≤ 400 chars
  eligibility: [str], timeline: [{label, date, detail}],
  judging: [{criterion, weight, description}],  // unique names, integer weights summing to 100
  faq: [{q, a, qid?: number}],       // qid links a reply to its source question
  rules: str,                       // optional organizer text, up to 20,000 characters, defaults to ''
  conflicts: [{field, listing_value, rules_value, rules_quote, note}], // strings, verified by server, defaults to []
  issues: [{ severity: 'blocker' | 'warning', field, message }] }  // AI-found contradictions / gaps
```

### New ops
| op | body | effect |
|---|---|---|
| `draft` | `{ brief }` (40–20000 chars) | AI drafts a new listing (status draft) |
| `revise` | `{ lid, note }` (≤ 1000 chars) | AI revises the current draft with the instruction |
| `reconcile` | `{ lid, rules }` (1–20000 chars) | owner compares the saved listing with official rules and stores the rules and verified conflicts without changing publication status |
| `listing` | `{ lid, draft }` | save organizer edits (validated, checks recomputed) |
| `publish` | `{ lid }` | fails with message while `checks` is non-empty |
| `samples` | `{ lid }` | published listing only: adds 6 fictional registered teams with submitted pitches |
| `screen` | `{ lid }` | AI scores every submitted entry against the judging rubric |
| `override` | `{ lid, tid, total }` | organizer overrides a total (0–100), or `null` to clear |
| `ask` | `{ eid, q }` (3–600 chars) | AI answers with a verified quote or escalates to the organizer |
| `reply` | `{ lid, qid, a, faq: bool }` | organizer answers and optionally adds or updates the FAQ row for this qid |
| `submit` (changed) | `{ eid, link, pitch }` | `pitch` (20–2000 chars) required when the event has `org: true` |

Publication, published edits and AI revisions require a valid title, host, summary, team size, judging criteria, both deadlines and a valid date for each timeline row. Submission cannot precede registration close. Only initial publication requires registration to still be open (end of day in Vietnam).

Reconciliation keeps up to 20 conflicts with a nonempty verbatim rules excerpt (up to 800 characters). Both reconciliation and Q&A collapse whitespace before checking quotes. Conflicts are advisory. Saving changed rules clears the old comparison. Edits and revisions discard findings for changed fields. Rules and findings stay out of public event snapshots. Saved rules can be quoted in answers immediately on published listings.

The AI helper returns `{ answer, found, source_field, quote }`. A supported answer names a top-level listing field or `rules` and quotes that source (up to 800 characters). Private issues and conflicts are excluded. Missing or unmatched evidence and concurrent listing changes escalate the question with a null answer. Both question views return null source fields for escalations and organizer replies. A verified substring establishes provenance only. It does not guarantee relevance.

Simulated AI compares labeled dates (day/month/year or ISO) and team-size phrases. It quotes matched FAQ answers and escalates unknown questions.

Changing criterion names or weights clears all reviews and resets `screened`. Resubmitting clears that team's review, including overrides. Screening skips changed submissions. A missing AI review retains its flag with `total: null` and ranks last unless overridden.

Simulated drafts use VND for briefs mentioning triệu, đ, ₫ or VND and USD otherwise.

AI ops may take 10–40 s. The UI shows progress and disables the button meanwhile. Errors come back as `{ error }` with HTTP status, like today.
