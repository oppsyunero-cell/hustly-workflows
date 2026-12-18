# Ask Hustly teammate handoff

**First task** — Bring captain recruitment into the current dark theme on a review branch. Open a pull request against `main` with mobile and desktop screenshots of the three recommendations and a pending invitation. Include the test results and any remaining issues.

[Try the demo](https://ask-hustly.onrender.com/) · [See the mobile reference](docs/captain-matches-mobile.png) · [Jump to integration steps](#integrate-with-main)

The last verified demo build was [`f5bc9a2`](https://github.com/oppsyunero-cell/hustly-workflows/commit/f5bc9a25b3511578dbc1e98252c27ba71b345bab) on `feat/ask-hustly`. It includes event recommendations, teammate matching, private invite codes and captain invitations. The dark theme, new logo and organizer AI limits are on `main`.

**Use fictional details only.** The demo shows sign-in codes on screen. Anyone can sign in as any address, and hosted data can reset. Keep keys, codes, private chat and account data out of GitHub and screenshots.

## Run a fresh demo

Use Node.js 26.14.0 from [.node-version](.node-version) and npm. In a new folder, run the following commands.

```sh
git clone --branch feat/ask-hustly https://github.com/oppsyunero-cell/hustly-workflows.git
cd hustly-workflows
npm ci --include=dev
npm run build
```

Create a local `.env` beside `package.json` with just these three lines. Leave SMTP unset. The local guide works without an API key.

```dotenv
AI_MODE=simulated
SEED_DEMO=1
DB_PATH=:memory:
```

Run `npm start` and open [127.0.0.1:4173](http://127.0.0.1:4173). Choose **Get started**, enter `captain@example.test`, click **Get test code** and enter the on-screen code. Restarting the server clears this in-memory demo.

## Check the captain experience

1. Open **GreenTech Hackathon → Create team**. Name the team **Climate Works**. Leave public listing off and click **Create team**.
2. Click **Find members**. Choose **Design → Weekends → Beginner-friendly**. On a fresh local demo, Mia Tran should lead the three cards, followed by Ken Pham and Hana Le. Check which preferences match on each card.
3. Type “Invite the first person”. The guide should highlight Mia. Only clicking **Invite** should send an in-app invitation. Pending invitations leave the roster at **1/5**.
4. Click **Manage invitations → Simulate acceptance**. Look for **2/5**, then **Remove demo member** to return to **1/5**. Simulation is available only for demo profiles.

For a two-person check, open a private window as `member@example.test`. In the same competition, choose **Join a team → Get invitations**, select the same preferences, then **Use these preferences → Enable invitations**. Refresh the captain window and run **Find members** again. Invite the second account. In the private window, refresh **My teams** and accept or decline. Check that the roster changes only on acceptance.

| Also try | Expected result |
| --- | --- |
| “I want to find events that does not need coding” | Three event cards with descriptions. **View 3 in Explore** shows the shortlist. Opening a card points to the next step. |
| “How do I join a team?” | The guide distinguishes friends from new teammates. Friends get the private code path without a matching interview. |
| “I need teammates for GreenTech Hackathon” | With the same three preferences, **Canopy Lab** leads the demo teams. Try **Request to join → Simulate approval** with a fresh account. |
| “What skills do I need?” or “Which one gives easy payout money?” | Check answers against the listing. Prize pools are distinct from individual payouts. The guide should never promise winnings. |

## Integrate with main

Start from a clean checkout. This creates a separate local branch. The trial merge used [`343546a`](https://github.com/oppsyunero-cell/hustly-workflows/commit/343546a) on `main`. Check for newer changes before resolving conflicts.

```sh
git fetch origin
git switch -c integrate/ask-hustly origin/main
git merge --no-commit origin/feat/ask-hustly
git status --short
```

1. Resolve [src/style.css](src/style.css) first. Keep the dark theme variables and `@source "./Guide.jsx";` from `main`. Keep `@import './invitations.css';` with the other imports and `@source "./Invitations.jsx";` with the other sources.
2. Run `npm run build` to regenerate the two conflicted bundles, `public/app.js` and `public/style.css`. Stage the files with `git add src/style.css public/app.js public/style.css`. Review `git status` and `git diff --cached --check`.
3. Check the cards, selected matches, pending state and invitation inbox at 390px and desktop widths. The recruitment rules in [src/guide.css](src/guide.css) and [src/invitations.css](src/invitations.css) still use light-theme colors. Adjust contrast with the theme variables, rebuild and stage any changes.
4. Run the checks below. After review, commit the integration on your branch and push it for a pull request. Keep the Render demo on its current build until the team decides to release.

```sh
node --test test/guest-scenarios.test.js test/team-scenarios.test.js test/guide-intents.test.js
npm test
npm run browser
```

The browser check expects Google Chrome. The full suite uses a local SMTP test server on IPv4 loopback. The handoff run used Chromium and forced IPv4 for that test server. The feature branch passed 243 tests. The temporary combined build passed 246, including the additional organizer checks. Both passed the desktop and mobile browser flow. These checks use simulated AI. Review visual contrast separately.

## Improve the guide

Open [docs/guide-scenarios.html](docs/guide-scenarios.html) locally after cloning to search the 160 synthetic questions, replies and datasets. The snapshot covers 80 guest, 48 team and private invitation, and 32 captain cases.

- For guest answers, start in [guest-coach.js](guest-coach.js) and [guide.js](guide.js). For matching, see [teaming.js](teaming.js) and [recruiting-guide.js](recruiting-guide.js). [recruiting.js](recruiting.js) and [server.js](server.js) enforce permissions and roster limits.
- [guide-intents.js](guide-intents.js) trains a local classifier on synthetic questions and labels at startup. No provider model was fine-tuned. With each question withheld in turn, the classifier alone got 8 right, missed 2 and deferred 150. The complete guide preserved all 160 tested routes and shortlists using the other rules and event data.
- For a missed question, record the screen, fictional profile, exact wording, actual result and expected next step. Add a distinct dataset to [guests.js](scenarios/guests.js) or [teams.js](scenarios/teams.js). Keep a second phrasing in the tests only. Reproduce the failure, fix the relevant logic and rerun the checks above.
