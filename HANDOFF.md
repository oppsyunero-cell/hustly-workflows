# Ask Hustly teammate handoff

**Ready for review.** The integration branch brings captain recommendations, private and public invitations, and contest comparisons into the dark theme. Check the three flows below before release.

[Team demo target](https://hustly-organizer-ai.onrender.com/) · [Prize comparison](docs/prize-guide-mobile.png) · [Captain reference](docs/captain-matches-mobile.png) · [Release checks](#release-checks)

Use the team's `hustly-organizer-ai` service for future releases. The deployed revision and automatic deployment setting still need verification in the Render workspace that owns this service. Check the linked repository, branch and live commit there. A pull request alone does not publish a release.

**Use fictional details only.** The demo shows sign-in codes on screen. Anyone can sign in as any address, and hosted data can reset. Keep keys, codes, private chat and account data out of GitHub and screenshots.

## Run a fresh demo

Use Node.js 26.14.0 from [.node-version](.node-version) and npm. In a new folder, run the following commands.

```sh
git clone --branch integrate/ask-hustly-contests https://github.com/oppsyunero-cell/hustly-workflows.git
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

## Compare contests as a guest

Start a new chat on Explore. A fresh local demo should give these results.

| Question | Expected behavior |
| --- | --- |
| “Which one gives easy payout money?” | Paper Trails, City Voices and Street Eats Pitch. Paper Trails has 24 entries for 4 awards and 8% prior finalists. |
| “Which of these pays the most?” | Street Eats Pitch moves to first place. The guide keeps the same three contests. |
| “How difficult is GreenTech Hackathon?” | High estimated difficulty. The demo has 600 entries for 8 awards and 68% prior finalists. |
| “What has a large prize pool but low competition?” | Climate Data Sprint leads on the ratio of pool size to estimated difficulty. |
| “Which contest has the smallest prize pool?” | City Voices has the smallest demo USD pool. Compare VND pools separately. |

Choose **View 3 in Explore**, expand a difficulty estimate, then open the event. Check that the figures agree and that the guide highlights the next registration step. Use **New chat** for a fresh comparison.

[events.js](events.js) supplies fictional counts for 18 sample competitions. Each team or solo entry competes once. Prior finalist share is a proxy for experience. An entry counts if at least one person has reached a previous final. Real organizer and external listings receive no simulated opponent data.

[contest-metrics.js](contest-metrics.js) computes difficulty as entries per paid place multiplied by one plus the fraction of entries with a prior finalist. Scores up to 10 are low, up to 25 are moderate, and higher scores are high. The thresholds and the weight on experience are demo assumptions. The score measures competitive pressure. It cannot predict project workload or a person’s probability of winning. Prize pools are totals across all awards.

[contest-coach.js](contest-coach.js) uses the requested sort and current event data. The balance option divides each pool by its difficulty score. Money rankings group currencies and compare amounts within a currency. Small, midrange and large refer to thirds of the open catalog for that currency. Equal amounts stay together. At least three distinct amounts are needed to assign a band. Ask for USD or VND to restrict the group. Without enough evidence for a difficulty ranking, the guide can return fewer than three results.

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

## Release checks

These checks use simulated AI. The browser run needs Chrome. The SMTP tests use an IPv4 loopback inbox. The Cloud runs used local Chromium and IPv4 for that inbox.

```sh
npm run build
npm test
npm run browser
node scripts/contest-report.js contest-review.html
```

Open `contest-review.html` locally. Search by question or recommended event, filter by goal and context, then inspect the dataset and expected order. The report comes from [1,000 reproducible cases](scenarios/contests.js) covering 100 base questions in ten contexts with different entry counts, prize pools, award counts and experience. One case intentionally has no eligible options. These are regression tests used to refine the guide. They are separate from the classifier’s training examples.

For deployment, verify that the approved commit is live on the team demo. Try the first two questions above in a fresh chat and check the invitation flow using fictional accounts. Do not publish to the earlier standalone demo.

## Improve the guide

Open [docs/guide-scenarios.html](docs/guide-scenarios.html) locally after cloning to search the 160 synthetic questions, replies and datasets. The snapshot covers 80 guest, 48 team and private invitation, and 32 captain cases.

- For guest answers, start in [guest-coach.js](guest-coach.js) and [guide.js](guide.js). For matching, see [teaming.js](teaming.js) and [recruiting-guide.js](recruiting-guide.js). [recruiting.js](recruiting.js) and [server.js](server.js) enforce permissions and roster limits.
- [guide-intents.js](guide-intents.js) trains a local classifier on synthetic questions and labels at startup. No provider model was fine-tuned. With each question withheld in turn, the classifier alone got 8 right, missed 2 and deferred 150. The complete guide preserved all 160 tested routes and shortlists using the other rules and event data.
- For a missed question, record the screen, fictional profile, exact wording, actual result and expected next step. Add a distinct dataset to [guests.js](scenarios/guests.js) or [teams.js](scenarios/teams.js). Keep a second phrasing in the tests only. Reproduce the failure, fix the relevant logic and rerun the checks above.
