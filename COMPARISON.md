# HACK@HUSTLY 2026 | Enhance · AI Organizer Assistant

**[inferred] Recommendation · medium confidence.** Show how an organizer catches conflicting rules before students act on them. Start with the real discrepancy below, let the organizer resolve it, then show a student which approved rule supports an answer. Keep screening advisory. Faster setup, fewer questions and willingness to pay remain unmeasured.

## The demo should start with a discrepancy

| Evidence | MIT $50K Vietnam registration | Team size |
|---|---|---|
| [observed] Hustly, [16 Dec capture](workflow-evidence.json) | 31 Dec 2026, 23:59 | 3–5 |
| [observed] Our [external fixture](events.js) | 31 Dec 2026, 23:59 ICT | 3–5 |
| [observed] Organizer, [2026 general rules, items 2–5](https://www.mit50kvn.org.vn/rules.php?lang=vi) and [application notice](https://mit50kvn.org.vn/index.php?lang=en) | Applications closed 22 Nov 2026, 23:59 ICT | Solo allowed, explicitly no team-size limit |

**[inferred] High confidence in the discrepancy, low in its cause.** A matching window could differ from an application window. Ask which action each date governs. Our copy inherits the ambiguity. A valid calendar date and a working external link cannot resolve it. One example says nothing about prevalence.

## What we could verify

**[observed] 17 Dec 2026.** The web reader returned shells for [Home](https://www.hustlyspace.com/) and [Welcome](https://www.hustlyspace.com/welcome). It could not render [Projects](https://www.hustlyspace.com/projects), the [MIT pool](https://www.hustlyspace.com/competition/9a2852c8-a876-4a7d-aa47-3ce5f9a909fe/pool) or the [prototype](https://hustly-organizer-ai.onrender.com/). Interactive browsing was unavailable. The MIT detail modal and other original screens below come from the team's [16 Dec audit](AUDIT.md) and [snapshot](workflow-evidence.json). No sign-in, demo account, form submission or personal data collection in this review.

**[observed]** Prototype evidence comes from the [UI](src/app.jsx), [server](server.js), [AI module](organizer.js), [catalog](events.js) and [demo notes](README.md). [Plan](PLAN.md) describes intent. [Tests](test/organizer.test.js) describe simulated coverage. Neither proves a live model run. **[observed]** means documented or visible in source, with high confidence within that scope. **[inferred]** marks interpretation or a proposal. Unknown organizer capabilities may exist behind login.

### Student experience

| Feature | Hustly Space | Prototype |
|---|---|---|
| [observed] Home | 212 competitions in the capture. Filters include field, host and audience. | 12 fictional fixtures, one external listing, plus published drafts. Filters include team size and deadline. Preferences match categories. |
| [observed] Welcome and sign-up | Both sign-up prompts led to Login, then account creation. Google sign-in was visible. | Email code and return to the selected action. Public preview exposes the code. |
| [observed] Dates | Welcome paired “23d left” with a July end date in December. Actual deadline unknown. | Open status and days left derive from the same closing timestamp. Source accuracy remains a separate issue. |
| [observed] MIT detail and pool | Register targeted login with Home as return path. Team match retained the pool. Apply led outside Hustly. | Visit organizer and Save only for this external event. No local MIT team formation or application receipt. |
| [observed] Team search | Pool showed vacancies, skill needs and a sign-in prompt to join. | Internal events support invite codes, public requests and captain approval. Public team data lacks skill requirements. |
| [observed] Projects | Standalone project creation route and an application step for role, skills and motivation. | Project links belong to competitions. No independent project marketplace. |
| [observed] After registration | Prior signed-in audit only, one HACK@HUSTLY case. Closed applications appeared before the pool's registration confirmation and two different round labels. | My events requires confirmed registration. Detail shows receipt, submission status, ICT deadline and captain action together. One submission window. |

### Organizer experience

| Feature | Hustly evidence and boundary | Prototype implementation |
|---|---|---|
| [observed] Setup | Public detail showed dates, team size and rounds. Authoring tools unknown. | Paste a brief, edit eligibility, timeline, rubric and FAQ, revise and publish to Explore. Live prompt requests Vietnamese or English to match the brief. |
| [observed] Quality checks | The audit documents inconsistent labels. Original validation rules unknown. | Initial publication checks dates, size bounds and rubric weights totaling 100%. AI issues can be dismissed. Published edits use structural checks only. |
| [observed] Q&A | No organizer inbox or answer workflow documented in the sample. | Signed-in students ask on organizer listings. The model receives listing facts. Unanswered questions go to the owner, who can add a reply to the FAQ. No supporting clause is displayed. |
| [observed] Judging | Round navigation documented. Private scoring and review tools unknown. | Live screening reads the pitch and URL text only. It scores each criterion from 1 to 5 with reasons and flags. The app ranks weighted totals, which the owner can override. |
| [observed] Review changes | Original version handling unknown. | Resubmission clears that review. Changing criterion names or weights clears all reviews and overrides. Description-only changes leave scores intact. |

### Where each wins

- **[inferred] Our advantage · medium.** A registered captain can see the receipt and next action without reconciling separate screens. Organizers can turn an unresolved question into a reusable answer in the same listing. Only the first benefit has a direct original-screen comparison. Neither has measured time savings.
- **[inferred] Original advantage · high on scope.** Hustly offers broader discovery, independent projects and skill-aware recruitment even for the sampled external contest. Our timeline cannot enforce advancement across rounds. The prototype has no production integration or demonstrated multi-judge workflow.
- **[observed] AI limit.** Without credentials, revision only records the instruction, Q&A matches FAQ words and screening rewards length and keyword overlap. The [sample pitches](organizer.js) are fictional, including their research numbers. The deployed mode was unverified.

## Comparable workflows

Public sources checked 17 Dec 2026. Each example describes the linked page only.

| Source | [observed] Practice | [inferred] Lesson for Hustly |
|---|---|---|
| Devpost · [judging setup](https://help.devpost.com/article/131-setting-up-judging), [questions](https://help.devpost.com/article/78-how-to-contact-the-hackathon-manager) | Hosts define criteria for judges. Participants can use discussion or email the manager. | Preserve human review and a private escalation path. |
| Unstop · [Protocol-03, 2026](https://unstop.com/hackathons/protocol-03-code-variant-1836910/amp) | This listing separates round requirements, evaluation criteria and shortlisting. | Show what qualifies a team for the next stage. |
| Kaggle · [Community Competitions](https://www.kaggle.com/about/community) (indexed text) | Self-service setup, preset metrics, live leaderboards and forums. | Compute objective totals in code. A subjective pitch score needs a reviewer. |
| Luma · [Creating an Event](https://help.luma.com/p/creating-an-event), [registration](https://help.luma.com/p/event-registration-process) | Hosts configure approval and waitlists. Pending guests receive status-specific email. | Distinguish requesting a place from securing one. |
| Eventbrite · [Creator's Guide](https://www.eventbrite.com/organizer/hub/learn/how-to-use-eventbrite/) | AI drafts summaries, descriptions and tags. | Lead with rule reconciliation. Copy generation alone is easy to compare. |
| Vietnam Informatics Association · [Procon Vietnam 2026 rules](https://www.olp.vn/procon-pmmn/procon) | The organizer directs rule Q&A and technical updates to a Facebook group. Group posts were not accessed. | Give organizers approved answers they can share across channels without importing chats. |

## Ranked changes for 19 Dec, 23:59 ICT

**[inferred] Estimates · medium confidence.** One developer, one day. S ≈ 1 hour, M ≈ 2–3, L ≈ 5+ including basic checks. Rank by estimated demo impact (1–5) divided by effort units (S=1, M=2, L=5). Ties favor evidence from Hustly. These are priorities, not predicted judge points. **Build 1–3** in roughly 5–7 hours if model access is ready.

**[observed]** The supplied brief weights feasibility **F** 25%, insight **I** 20%, vision **V** 20%, creativity **C** 15%, product understanding **U** 10%, prototype & AI **A** 10%.

| Rank | Problem → smallest change | AI role | Criteria | Impact/effort | Risk and control |
|---|---|---|---|---|---|
| [inferred] **1 BUILD** | Published dates can be reversed. Recheck valid dates and ordering on edits, allowing registration already closed. | None. Enforce on server. | F, U | 4/S = 4 | Blocking harmless edits. Test a closed event with submissions open. |
| [inferred] **2 BUILD** | MIT facts conflict. Compare two labeled excerpts before draft normalization. Show both values and source links for organizer review. | Extract which action each Vietnamese rule governs and identify exceptions. Code compares values. | I, C, A | 5/M = 2.5 | Our 10-person cap cannot express unlimited teams. Flag for review, never auto-publish. |
| [inferred] **3 BUILD** | Students cannot verify replies. Return a listing field and verbatim excerpt, show it below the answer, escalate if absent or unmatched. | Essential for mapping paraphrases to clauses. Verify excerpts in code. | F, I, A | 5/M = 2.5 | A real quote can be irrelevant. Test a near-miss and an unknown. |
| [inferred] 4 | Missing criterion scores default to 1. Send incomplete reviews to manual review with no total. | None. Check completeness. | F, U | 2/S = 2 | Confusion with zero. Use a separate queue. |
| [inferred] 5 | A rewritten rubric description can leave stale reviews. Warn before saving and mark affected reviews stale. | None. Compare versions. | F, U | 4/M = 2 | Lost overrides. Preserve prior totals for review. |
| [inferred] 6 | Similar questions may recur across channels. Group Vietnamese paraphrases for approval and copy a sanitized FAQ reply. | Essential for semantic grouping across phrasing. | I, V, C | 4/M = 2 | Different eligibility cases merged. Require human selection. |
| [inferred] 7 | Costs are invisible. Show model calls, tokens, failures and elapsed time per event. | None. Instrument calls. | F, V | 3/M = 1.5 | Retry undercount. Reconcile with provider usage. |
| [inferred] 8 | New organizers may reuse outdated rules. Clone a prior listing with dates cleared and FAQ marked for review. | Optional for spotting stale terms. | V, F | 3/M = 1.5 | Copied private material. Copy approved public fields only. |
| [inferred] 9 | Timeline rows cannot gate submissions. Add a second round with explicit advancement and a per-team next action. | None. Use registration and advancement state. | U, F | 5/L = 1 | Wrong access. Test eliminated and advanced teams. |
| [inferred] 10 | Ranking may anchor judges. Hide AI totals until an independent score is entered, then compare reasons. | Useful for evidence summaries. Humans decide. | F, C | 4/L = 0.8 | Extra judge permissions and bias. Pilot on anonymized examples. |

**[inferred] Demo test.** Run the MIT comparison in live mode on public text only. Keep the historical case unpublished. On a separate fictional future event, reject reversed dates, publish corrected rules, then ask “Hai trường có thể lập chung đội không?” with and without a same-school clause. Show the citation or escalation, organizer reply → FAQ, captain submission → screen → override. Compare against simulation on the same inputs. Label any replay. A simulation alone cannot establish live AI quality.

## What would justify shipping?

**[inferred] 1–3 month pilot · medium confidence.** Start with one consenting competition office, organizer-pasted rules, existing listing IDs and an owner approval step. Confirm Hustly can expose those fields and enforce permissions first. Add cited Q&A next. Keep judging in shadow mode until reviewed. Use a private environment, remove identifiers and cap spend per event. No group scraping or training dataset required for this proposal.

**[inferred] Buyer and growth · low confidence.** Test a per-event fee with the university office or sponsor funding organizer operations. Keep student access free. Organizers share approved FAQ links → students return with uncovered questions → organizers improve the listing → next season starts from reviewed rules. Measure repeat publishing and ask the budget holder for a paid pilot.

### Evidence to collect before making claims

All rows are **[inferred] research proposals**. Use consented, de-identified examples. Report sample sizes, dates and failures. No interviews or benchmarks were conducted here.

| Ask or observe | Measure against a baseline |
|---|---|
| Organizer — “Walk me through the last rule change. Which date applied to matching, applying and submitting? Where did you correct it?” | Compare dated listing–rule pairs. Count confirmed conflicts / pairs checked by field. Record unresolved cases separately. |
| Organizer — “Show how you set up your last event. Which fields needed a second check?” | Same brief, manual vs assisted, alternate order. Median minutes to approved listing, wrong fields / checked fields, missed conflicts and false alarms. |
| Organizer — “Which questions came back after you replied? Which needed a private answer?” | Label answerable and unknown questions first. Compare live vs simulation on supported answers / answers given, correct escalations / unknowns and median staff minutes per question. |
| Student — “Registration just closed. Show whether your team is in, who submits and by when.” | Compare approved screen examples. Count correct unaided responses / attempts, time to next action and mistaken registration claims. |
| Judge — “What evidence would change your score? Which entries need a second reader?” | Blind human scores first. Compare per-criterion gaps, unsupported reasons and overrides / reviewed entries. Track missing reviews separately. |
| Buyer — “Who approved the last event budget? What cost would this replace?” | Sum actual billed drafting, Q&A, screening and retries per event. Add staff review cost. Compare with manual cost, pilot commitments and repeat hosts / eligible hosts. |
