// Run locally with node test/release-smoke.mjs. Use --live for guest-only
// checks against the public team demo. No accounts, emails or mutations.
import assert from 'node:assert/strict'
import { randomInt } from 'node:crypto'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'

const live = process.argv.includes('--live')
const origin = live ? 'https://hustly-organizer-ai.onrender.com' : 'http://127.0.0.1:4658'
let seed = Number(process.env.TEST_SEED ?? randomInt(2 ** 32))
console.log('Testing', origin, 'with TEST_SEED=' + seed)
const draw = (items) => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return items[Math.floor((seed / 2 ** 32) * items.length)]
}
const choose = (items, n) => {
  const copy = [...items]
  return Array.from({ length: n }, () => copy.splice(copy.indexOf(draw(copy)), 1)[0])
}
const click = (scope, name) => scope.getByRole('button', { name, exact: true }).click()
const money = (e) => e.currency || 'USD'
const pressure = ({ field: f }) => ((100 + f.experienced) * f.entries) / f.places
const queries = [
  ['Which contests are the hardest to win?', (e) => -pressure(e)],
  ['Where are the fewest competitors?', (e) => e.field.people],
  ['Which field has the fewest veterans?', (e) => e.field.experienced],
  ['What has the best balance of prize size and difficulty?', (e) => -e.prize / pressure(e)],
  ['Which contests have the most paid places?', (e) => -e.field.places],
  ['Which events have the fewest entries per award?', (e) => e.field.entries / e.field.places],
  ['Which contest has the most experienced field?', (e) => -e.field.experienced],
  ['Which contest has the biggest crowd?', (e) => -e.field.people],
]

let server, browser
try {
  if (!live) {
    server = spawn(process.execPath, ['server.js'], {
      env: {
        ...process.env,
        PORT: '4658',
        HOST: '127.0.0.1',
        NODE_ENV: 'test',
        AI_MODE: 'simulated',
        SEED_DEMO: '1',
        DB_PATH: ':memory:',
        SMTP_HOST: '',
        SMTP_USER: '',
        SMTP_PASS: '',
        APP_ORIGIN: '',
        RENDER_EXTERNAL_URL: '',
      },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    await once(server.stdout, 'data')
  }
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', () => errors.push('Browser exception'))
  page.setDefaultTimeout(12000)
  const res = await page.goto(origin, { timeout: 90000 })
  assert.equal(res.status(), 200)
  assert.equal(new URL(page.url()).origin, origin)
  await page.getByRole('heading', { name: 'Explore competitions' }).waitFor()
  const snapshot = await page.request.get(origin + '/api')
  assert.equal(snapshot.status(), 200)
  const { events, user } = await snapshot.json()
  assert.equal(user, null)
  const open = events.filter((e) => e.closes > Date.now())
  const demos = open.filter((e) => !e.external && !e.org)
  const js = await page.request.get(origin + '/app.js')
  const css = await page.request.get(origin + '/style.css')
  const assetsMatch =
    (await js.body()).equals(readFileSync('public/app.js')) &&
    (await css.body()).equals(readFileSync('public/style.css'))
  console.log('Checked-in frontend bundles match:', assetsMatch)
  assert(demos.length >= 3, 'Need at least three open demo contests')
  const widths = [
    draw([320, 360, 375, 390, 414]),
    draw([768, 820, 912]),
    draw([1152, 1280, 1366, 1440]),
  ]
  const visibleIds = () =>
    page
      .locator('article h3 button')
      .evaluateAll((buttons) => buttons.map((b) => b.getAttribute('data-guide').slice(6)))
  for (const [i, event] of choose(demos, 3).entries()) {
    const width = widths[i]
    await page.setViewportSize({ width, height: draw([720, 800, 855, 900]) })
    const search = page.getByLabel('Search competitions')
    await search.fill(event.title)
    await click(page, event.title)
    const dialog = page.getByRole('dialog')
    await dialog.getByText(event.title, { exact: true }).first().waitFor()
    if (event.field) {
      await dialog.locator('.contest-field summary').click()
      await dialog
        .getByText(new RegExp(event.field.entries + ' entries'))
        .first()
        .waitFor()
    }
    await click(dialog, 'Close')
    await click(page, 'Clear search')
    await click(page, event.type)
    await click(page, 'Filters')
    await page.getByLabel('Location').selectOption(event.location)
    await click(page, 'Apply filters')
    const sort = draw(['Deadline', 'Prize pool'])
    await page.getByLabel('Sort competitions').selectOption(sort)
    const expected = open
      .filter((e) => e.type === event.type && e.location === event.location)
      .sort((a, b) =>
        sort === 'Deadline'
          ? a.closes - b.closes
          : money(a).localeCompare(money(b)) || (b.prize || 0) - (a.prize || 0),
      )
    assert.deepEqual(
      await visibleIds(),
      expected.map((e) => e.id),
    )
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width)
    console.log(
      'PASS search, details, category, location, sort and layout',
      width,
      event.type,
      sort,
    )
    await page.reload()
    await page.getByRole('heading', { name: 'Explore competitions' }).waitFor()
  }
  assert(
    demos.every((e) => e.field?.places > 0),
    'This server does not expose the new contest fields',
  )
  await click(page, 'Ask Hustly')
  const input = page.getByLabel('Message Hustly')
  const turn = page.locator('.guide-turn').last()
  async function check(question, score, candidates = demos) {
    const response = page.waitForResponse(
      (r) => r.url() === origin + '/api' && r.request().method() === 'POST',
    )
    await input.fill(question)
    await input.press('Enter')
    const reply = await response
    assert.equal(reply.status(), 200)
    const result = await reply.json()
    const expected = [...candidates]
      .sort((a, b) => score(a) - score(b) || a.id.localeCompare(b.id))
      .slice(0, 3)
    assert.deepEqual(
      result.search?.picks,
      expected.map((e) => e.id),
      question,
    )
    await turn.locator('.guide-choice').nth(2).waitFor()
    assert.deepEqual(
      await turn.locator('.guide-choice strong').allTextContents(),
      expected.map((e) => e.title),
    )
    assert.match(result.answer, /no payout is guaranteed/i)
    assert(await page.locator('.guide-log').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    console.log('PASS', question)
    return expected
  }
  for (const [i, [question, score]] of choose(queries, 4).entries()) {
    await page.setViewportSize({ width: widths[i % 3], height: 820 })
    await check(question, score)
    await click(page, 'New chat')
  }
  const shortlist = await check('Which one gives easy payout money?', pressure)
  const ranked = await check('Which of these pays the most?', (e) => -e.prize, shortlist)
  await click(page, 'View 3 in Explore')
  await page.getByText('Hustly guide picks').waitFor()
  assert.deepEqual(
    await visibleIds(),
    ranked.map((e) => e.id),
  )
  await page.locator('article .contest-field summary').first().click()
  await page.locator('article .contest-field[open]').waitFor()
  await click(page, 'All competitions')
  await click(page, 'Ask Hustly')
  await click(page, 'New chat')
  const message = async (question) => {
    await input.fill(question)
    await input.press('Enter')
  }
  await message('I want to find events that does not need coding')
  await turn.locator('.guide-choice').nth(2).waitFor()
  const titles = await turn.locator('.guide-choice strong').allTextContents()
  assert.equal(new Set(titles).size, 3)
  for (const title of titles) assert(open.some((e) => e.noCode && e.title === title))
  const chosen = draw(titles)
  await click(turn, 'View ' + chosen)
  const action = open.find((e) => e.title === chosen).min === 1 ? 'Register solo' : 'Create team'
  await page.locator('[data-guide="' + action + '"].guide-highlight').waitFor()
  await click(page, 'Close')
  console.log('PASS three no-code picks and correct pointed action', action)
  await click(page, 'Ask Hustly')
  await click(page, 'New chat')
  await click(page, 'How do I join a team?')
  await click(turn, 'Team up with friends')
  await turn.getByText(/share the invite code privately/).waitFor()
  assert.equal(await turn.locator('.team-options').count(), 0)
  console.log('PASS private invitations skip the matching interview')
  await message('I need teammates for GreenTech Hackathon')
  await click(turn, 'Design')
  await click(turn, draw(['Weekends', 'Weeknights']))
  await click(turn, 'Beginner-friendly')
  await turn.locator('.team-choices .guide-choice').nth(2).waitFor()
  assert.equal(await turn.locator('.team-choices .guide-choice').count(), 3)
  console.log('PASS public matching asks for preferences and offers three teams')
  await click(page, 'New chat')
  await message('I’m looking for members')
  await turn.getByText(/Sign in and open a team you captain/i).waitFor()
  assert.equal(await page.locator('.recruit-person').count(), 0)
  console.log('PASS recruiting as a guest requires sign-in before seeing candidates')
  assert.equal(errors.length, 0)
  console.log('PASS shortlist, field details and browser errors')
  assert(assetsMatch, 'Deployed assets differ from the release')
} finally {
  await browser?.close()
  server?.kill()
}
