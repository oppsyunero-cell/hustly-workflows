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
3. **Publish** → the listing appears in Explore for students. Server blocks publishing while hard checks fail.
4. Students open the listing → **Ask a question** → AI answers from the listing. If unsure, the question is escalated.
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
```js
{
  ai: 'live' | 'simulated',          // simulated = no ANTHROPIC_API_KEY; UI shows a small "Simulated AI" badge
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
      questions: [{ id, uid, name, q, a, by: 'ai' | 'organizer' | null, escalated: bool, at }] } ],
  asked: [{ id, eid, q, a, by, escalated, at }] // the signed-in user's own questions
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
  issues: [{ severity: 'blocker' | 'warning', field, message }] }  // AI-found contradictions / gaps
```

### New ops
| op | body | effect |
|---|---|---|
| `draft` | `{ brief }` (40–20000 chars) | AI drafts a new listing (status draft) |
| `revise` | `{ lid, note }` (≤ 1000 chars) | AI revises the current draft with the instruction |
| `listing` | `{ lid, draft }` | save organizer edits (validated, checks recomputed) |
| `publish` | `{ lid }` | fails with message while `checks` is non-empty |
| `samples` | `{ lid }` | published listing only: adds 6 fictional registered teams with submitted pitches |
| `screen` | `{ lid }` | AI scores every submitted entry against the judging rubric |
| `override` | `{ lid, tid, total }` | organizer overrides a total (0–100), or `null` to clear |
| `ask` | `{ eid, q }` (≤ 600 chars) | AI answers from the listing; escalates if the answer is not in the listing |
| `reply` | `{ lid, qid, a, faq: bool }` | organizer answers and optionally adds or updates the FAQ row for this qid |
| `submit` (changed) | `{ eid, link, pitch }` | `pitch` (20–2000 chars) required when the event has `org: true` |

Initial publication requires all checks. Published edits and revisions only require a valid title, host, summary, team size and judging criteria. Changing criterion names or weights clears all reviews and resets `screened`. Resubmitting clears that team's review, including overrides. Screening skips changed submissions. A missing AI review retains its flag with `total: null` and ranks last unless overridden.

Simulated drafts use VND for briefs mentioning triệu, đ, ₫ or VND and USD otherwise.

AI ops may take 10–40 s. The UI shows progress and disables the button meanwhile. Errors come back as `{ error }` with HTTP status, like today.
