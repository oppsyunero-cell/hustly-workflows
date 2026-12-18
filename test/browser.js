import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
const server = spawn(process.execPath, ['server.js'], {
  windowsHide: true,
  env: {
    ...process.env,
    NODE_ENV: 'test',
    AI_MODE: 'simulated',
    SEED_DEMO: '1',
    PORT: '4421',
    DB_PATH: ':memory:',
    SMTP_HOST: '',
    SMTP_PASS: '',
    SMTP_USER: '',
    APP_ORIGIN: '',
  },
})
await once(server.stdout, 'data')
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
async function setup(width) {
  const p = await browser.newPage({ viewport: { width, height: 850 } })
  p.setDefaultTimeout(4500)
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto('http://127.0.0.1:4421')
  await p.getByRole('heading', { name: 'Explore competitions' }).waitFor()
  assert.equal(await p.evaluate(() => document.body.scrollWidth), width)
  return p
}
async function auth(p, { email, phone }) {
  if (phone) {
    await click(p, 'Phone')
    await p
      .getByText('Demo: no SMS is sent, the code is shown on screen.')
      .waitFor()
    await p.getByLabel('Phone number').fill(phone)
  } else await p.getByLabel('Email address').fill(email)
  await click(p, 'Get test code')
  const code = (await p.getByText(/Test code \d+/).innerText()).match(
    /\d{6}/,
  )[0]
  await p.getByPlaceholder('000000').fill(code)
  await click(p, 'Verify and continue')
  await p.locator('.account').waitFor()
}
try {
  const a = await setup(1360),
    b = await setup(390)
  await b.setViewportSize({ width: 320, height: 568 })
  await b.getByRole('button', { name: 'Filters' }).click({ trial: true })
  await b.getByRole('button', { name: 'Ask Hustly' }).click({ trial: true })
  await b.setViewportSize({ width: 390, height: 850 })
  await click(a, 'Ask Hustly')
  const input = a.getByLabel('Message Hustly')
  assert.equal(
    await input.evaluate((el) => el === document.activeElement),
    true,
  )
  await input.fill('Where can I filter competitions?')
  await input.press('Enter')
  const filters = a.locator('[data-guide="Filters"]')
  await a.getByRole('button', { name: 'Show me · Filters' }).waitFor()
  await filters.evaluate(node => node.setAttribute('aria-disabled', 'true'))
  await click(a, 'Show me · Filters')
  await a.getByRole('alert').getByText(/unavailable/).waitFor()
  assert.equal(await a.locator('.guide-highlight').count(), 0)
  await filters.evaluate(node => node.removeAttribute('aria-disabled'))
  await click(a, 'Show me · Filters')
  await a.locator('[data-guide="Filters"].guide-highlight').waitFor()
  assert.equal(await a.getByRole('dialog').count(), 0)
  await click(a, 'Back to chat')
  await click(a, 'New chat')
  await a
    .getByRole('button', { name: 'Which events can I enter solo?' })
    .waitFor()
  await input.fill('I want to find events that does not need coding')
  await input.press('Enter')
  const choices = a.locator('.guide-choice')
  await choices.nth(2).waitFor()
  assert.deepEqual(await choices.locator('strong').allTextContents(), [
    'Future Forms',
    'Capital Case Cup',
    'Street Eats Pitch',
  ])
  assert.equal(await choices.locator('span span').count(), 3)
  assert.equal(await a.locator('.guide-suggestions').count(), 0)
  await click(a, 'View Capital Case Cup')
  await a.locator('[data-guide="Create team"].guide-highlight').waitFor()
  await click(a, 'Back to chat')
  assert.equal(await a.locator('.guide-suggestions').count(), 0)
  await click(a, 'Show me · Create team')
  await click(a, 'Close')
  await click(a, 'Ask Hustly')
  await click(a, 'View 3 in Explore')
  await a.getByText('Hustly guide picks').waitFor()
  assert.equal(await a.locator('article').count(), 3)
  await click(a, 'Future Forms')
  await a.locator('[data-guide="Register solo"].guide-highlight').waitFor()
  await click(a, 'Close')
  await click(a, 'All competitions')
  await click(a, 'Ask Hustly')
  await click(a, 'Show more')
  await choices.nth(5).waitFor()
  assert.equal(
    new Set(await choices.locator('strong').allTextContents()).size,
    6,
  )
  await a.keyboard.press('Escape')
  await click(a, 'Next featured competition')
  await click(a, 'Previous featured competition')
  await click(a, 'View competition')
  await click(a, 'Create team')
  await auth(a, { email: 'captain@example.test' })
  await a.getByLabel('Team name').fill('Example team')
  // Inviting a friend privately never starts the matching interview.
  assert.equal(await a.getByRole('checkbox').isChecked(), false)
  assert.equal(await a.locator('.team-options').count(), 0)
  await click(a, 'Create team')
  await a.getByText(/Invite code/).waitFor()
  const code = await a.locator('.note b').innerText()
  assert.equal(code.length, 12)
  await click(a, 'Ask Hustly')
  await click(a, 'How do I register?')
  await a.locator('.guide-answer').getByText(/add 1 more member/i).waitFor()
  assert.equal(await a.locator('.guide-show').count(), 0)
  await input.fill('When does registration close?')
  await input.press('Enter')
  await a.locator('.guide-answer').getByText(/GreenTech Hackathon closes/).waitFor()
  await click(a, 'New chat')
  await input.fill('I’m looking for members')
  await input.press('Enter')
  const interview = a.locator('.team-options')
  await click(interview, 'Design')
  await click(interview, 'Weekends')
  await click(interview, 'Beginner-friendly')
  const profiles = a.locator('.recruit-person')
  await profiles.nth(2).waitFor()
  assert.equal(await profiles.count(), 3)
  assert.match(await profiles.first().innerText(), /Mia Tran/)
  assert.equal(await a.locator('.invite-row').count(), 0)
  await input.fill('Invite the first person')
  await input.press('Enter')
  await a.locator('.recruit-person[data-selected]').waitFor()
  assert.equal(await a.locator('.invite-row').count(), 0)
  await click(a, 'Invite Mia Tran to Example team')
  await a.locator('.recruit-sent').getByText('Mia Tran').waitFor()
  assert.equal(await profiles.count(), 2)
  await click(a, 'Manage invitations (1)')
  await a.locator('[data-guide="Simulate acceptance"].guide-highlight').waitFor()
  await click(a, 'Simulate acceptance')
  await a.getByText('Example team · 2/5').waitFor()
  await click(a, 'Remove demo member')
  await a.getByText('Example team · 1/5').waitFor()
  await click(a, 'Find members')
  await click(interview, 'Invite someone I know')
  await a.getByRole('button', { name: 'Show me · Copy' }).waitFor()
  assert.equal(await profiles.count(), 0)
  await click(a, 'New chat')
  await click(a, 'Close chat')
  await click(a, 'Close')
  await click(a, 'My events')
  await a.getByText('No registrations yet').waitFor()
  // Simulate a transport that still resolves after cancellation.
  await a.evaluate(() => {
    document.querySelector('[data-guide="My teams"]').parentElement.inert = true
    const original = window.fetch
    window.fetch = (url, options) => {
      if (JSON.parse(options?.body || '{}').op !== 'chat') return original(url, options)
      window.chatSignal = options.signal
      window.chatControls = JSON.parse(options.body).controls
      return new Promise(resolve => {
        window.replyLate = () => resolve(Response.json({ answer: 'Stale answer' }))
      })
    }
    window.restoreFetch = () => { window.fetch = original }
  })
  await click(a, 'Ask Hustly')
  for (const action of ['New chat', 'Saved']) {
    await input.fill('Pending question')
    await input.press('Enter')
    await a.getByText('Thinking…').waitFor()
    if (action === 'New chat') {
      assert.ok(await a.evaluate(() => !window.chatControls.includes('My teams')))
      await a.evaluate(() => { document.querySelector('[data-guide="My teams"]').parentElement.inert = false })
    }
    await click(a, action)
    assert.ok(await a.evaluate(() => window.chatSignal.aborted))
    await a.evaluate(() => window.replyLate())
    if (action === 'Saved') await click(a, 'Ask Hustly')
    await a.getByText('How can I help?').waitFor()
    assert.equal(await a.locator('.guide-turn').count(), 0)
  }
  await a.evaluate(() => window.restoreFetch())
  await click(a, 'Close chat')
  await b.emulateMedia({ reducedMotion: 'reduce' })
  await click(b, 'Ask Hustly')
  await click(b, 'Which events can I enter solo?')
  await click(b, 'View Future Forms')
  await b.locator('[data-guide="Register solo"].guide-highlight').waitFor()
  await click(b, 'Back to chat')
  assert.equal(await b.locator('.guide-suggestions').count(), 0)
  await click(b, 'Show me · Sign in to register solo')
  await b.locator('[data-guide="Register solo"].guide-highlight').waitFor()
  await click(b, 'Back to chat')
  await b.keyboard.press('Escape')
  await b
    .getByRole('dialog')
    .getByText('Future Forms', { exact: true })
    .waitFor()
  await click(b, 'Close')
  await b.evaluate(() => window.scrollTo(0, 0))
  await click(b, 'View competition')
  await click(b, 'Join a team')
  await auth(b, { phone: '0912345678' })
  assert.equal(await b.locator('.team-options').count(), 0)
  await b.getByLabel('Invite code').fill(code)
  await click(b, 'Join with code')
  await b.getByText('Your captain will register the team.').waitFor()
  await click(b, 'Close')
  await click(a, 'My teams')
  await click(a, 'Refresh')
  await a.getByText('2/5 joined').waitFor()
  await click(a, 'Example team')
  await click(a, 'Register team')
  await click(a.getByRole('alertdialog'), 'Register team')
  await a.getByText(/Registered · #/).waitFor()
  await click(a, 'Submit project')
  await a.getByLabel('Project URL').fill('https://example.test/entry')
  await click(a, 'Submit project link')
  await a.getByText('Project submitted').waitFor()
  await b.reload()
  await click(b, 'My events')
  await click(b, 'GreenTech Hackathon')
  assert.equal(
    await b.getByRole('link', { name: 'View project' }).getAttribute('href'),
    'https://example.test/entry',
  )
  await click(b, 'Close')
  await click(b, 'Explore')
  await click(b, 'Save AI Innovation Sprint')
  await b.getByRole('button', { name: 'Unsave AI Innovation Sprint' }).waitFor()
  await click(b, 'Saved')
  assert.equal(await b.locator('article').count(), 1)
  await click(b, 'Explore')
  await click(b, 'My account')
  await b.getByText('+84912345678', { exact: true }).waitFor()
  await b.getByLabel('Display name').fill('Demo viewer')
  await b.getByLabel('Design', { exact: true }).check()
  await click(b, 'Save preferences')
  await b.getByText('Demo viewer').waitFor()
  assert.equal(
    await b.locator('article h3').first().innerText(),
    'Future Forms',
  )
  await click(b, 'Filters')
  await b.getByLabel('Location').selectOption('Online')
  await click(b, 'Apply filters')
  await b.getByLabel('Search competitions').fill('Future Forms')
  await click(b, 'Future Forms')
  await click(b, 'Register solo')
  await click(b.getByRole('alertdialog'), 'Register solo')
  await b.getByText(/Registered · #/).waitFor()
  await click(b, 'Close')
  await click(b, 'My events')
  assert.equal(await b.locator('article').count(), 2)
  await click(a, 'Close')
  await click(a, 'My events')
  assert.equal(await a.locator('article').count(), 1)
  await click(b, 'Organize')
  await click(b, 'Ask Hustly')
  await click(b, 'How do I host a competition?')
  await click(b, 'Show me · New competition')
  await b.locator('[data-guide="New competition"].guide-highlight').waitFor()
  await click(b, 'My account')
  await click(b, 'Sign out')
  await click(b, 'Ask Hustly')
  assert.equal(await b.locator('.guide-turn').count(), 0)
  await b.getByRole('button', { name: 'Get started' }).waitFor()
  const seeker = await setup(390)
  const log = seeker.getByRole('log')
  const ask = async (message) => {
    const input = seeker.getByLabel('Message Hustly')
    await input.fill(message)
    await input.press('Enter')
  }
  await click(seeker, 'Ask Hustly')
  await ask('Which one gives easy payout money?')
  const ranked = log.locator('.guide-turn').last()
  await ranked.locator('.guide-choice').nth(2).waitFor()
  assert.deepEqual(await ranked.locator('.guide-choice strong').allTextContents(), [
    'Paper Trails', 'City Voices', 'Street Eats Pitch',
  ])
  await ranked.getByText(/24 entries.*4 awards/).waitFor()
  await ask('Which of these pays the most?')
  await ranked.getByText(/Largest prize pools/).waitFor()
  assert.equal(await ranked.locator('.guide-choice strong').first().innerText(), 'Street Eats Pitch')
  await click(seeker, 'View 3 in Explore')
  const detail = seeker.locator('article .contest-field').first()
  await detail.locator('summary').click()
  await detail.getByText(/78 people are competing/).waitFor()
  await click(seeker, 'All competitions')
  await click(seeker, 'Ask Hustly')
  await click(seeker, 'New chat')
  await click(seeker, 'How do I join a team?')
  await click(log, 'Team up with friends')
  await log.getByText(/share the invite code privately/).waitFor()
  assert.equal(await log.locator('.team-options').count(), 0)
  await ask('I need teammates for GreenTech Hackathon')
  await click(log, 'Design')
  await ask('Saturday mornings')
  await click(log, 'Beginner-friendly')
  assert.equal(await log.locator('.team-choices .guide-choice').count(), 3)
  assert.equal(
    await log.locator('.guide-choice strong').first().innerText(),
    'Canopy Lab',
  )
  await click(log, 'Review Canopy Lab')
  await auth(seeker, { email: 'matcher@example.test' })
  await seeker
    .locator('[data-guide="Request to join"].guide-highlight')
    .waitFor()
  await seeker.getByText(/Mai Tran .Coding./).waitFor()
  await click(seeker, 'Request to join')
  await click(seeker, 'Simulate approval')
  await seeker.getByText('Canopy Lab · 3/5').waitFor()
  await click(seeker, 'Leave team')
  await click(seeker.getByRole('alertdialog'), 'Leave team')
  await click(seeker, 'Join a team')
  await seeker.getByRole('button', { name: 'Check fit' }).first().click()
  await log.getByText(/like to contribute/).waitFor()
  await click(log, 'I already know my teammates')
  assert.equal(await log.locator('.team-options').count(), 0)
  await seeker.keyboard.press('Escape')
  await click(seeker, 'Close')
  await click(seeker, 'View competition')
  await click(seeker, 'Create team')
  await seeker.getByLabel('Team name').fill('Design circle')
  await seeker.getByRole('checkbox').check()
  await click(log, 'Research')
  await click(log, 'Weekends')
  await click(log, 'Design')
  await click(log, 'Use these preferences')
  await click(seeker, 'Create team')
  await seeker.getByText(/Invite code/).waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'PASS desktop + mobile: OTP, resume, invite, roster, registration, project, preferences, filters, bookmarks, guide chat and pointing, isolation, logout',
  )
} finally {
  await browser.close()
  server.kill()
}
