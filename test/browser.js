import { launchBrowser } from './launchBrowser.js'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
const server = spawn(process.execPath, ['server.js'], {
  windowsHide: true,
  env: {
    ...process.env,
    NODE_ENV: 'test',
    PORT: '4421',
    DB_PATH: ':memory:',
    SMTP_HOST: '',
    SMTP_PASS: '',
    SMTP_USER: '',
    APP_ORIGIN: '',
  },
})
await once(server.stdout, 'data')
const browser = await launchBrowser().catch((err) => {
  server.kill()
  throw err
})
const errors = []
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
async function setup(width, { offlineStream = false } = {}) {
  const p = await browser.newPage({ viewport: { width, height: 850 } })
  if (offlineStream)
    await p.addInitScript(() => {
      window.EventSource = undefined
    })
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
  await p.getByLabel('Display name').fill(phone ? 'Minh' : 'Mira')
  await click(p, 'Continue')
  await p.locator('.account').waitFor()
}
try {
  const a = await setup(1360),
    b = await setup(390, { offlineStream: true })
  await click(a, 'Next featured competition')
  await click(a, 'Previous featured competition')
  await click(a, 'View competition')
  await click(a, 'Create team')
  await auth(a, { email: 'captain@example.test' })
  await a.getByLabel('Team name').fill('Example team')
  await a.getByRole('checkbox').check()
  await click(a, 'Create team')
  await a.getByText(/Invite code/).waitFor()
  const code = await a.locator('.note b').innerText()
  assert.equal(code.length, 12)
  await click(a, 'Close')
  await click(a, 'My events')
  await a.getByText('No registrations yet').waitFor()
  await click(b, 'View competition')
  await click(b, 'Join a team')
  await auth(b, { phone: '0912345678' })
  await b.getByLabel('Invite code').fill(code)
  await click(b, 'Join with code')
  await b.getByText('Your captain will register the team.').waitFor()
  await click(b, 'Close')
  await click(b, 'My events')
  await b.getByText('No registrations yet').waitFor()
  await click(a, 'My teams')
  await a.getByText('2/5 joined').waitFor()
  await click(a, 'Example team')
  await click(a, 'Register team')
  await click(a.getByRole('alertdialog'), 'Register team')
  await a.getByText(/Registered · #/).waitFor()
  // Receipts must also appear automatically without EventSource.
  await b
    .getByRole('button', { name: 'GreenTech Hackathon', exact: true })
    .waitFor({ timeout: 8000 })
  await click(a, 'Submit project')
  await a.getByLabel('Project URL').fill('https://example.test/entry')
  await click(a, 'Submit project link')
  await a.getByText('Project submitted').waitFor()
  await click(b, 'GreenTech Hackathon')
  await b.getByRole('link', { name: 'View project' }).waitFor({ timeout: 8000 })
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
  await click(b, 'My account')
  await click(b, 'Sign out')
  await b.getByRole('button', { name: 'Get started' }).waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'PASS desktop + mobile: OTP, resume, invite, roster, registration, project, preferences, filters, bookmarks, isolation, logout',
  )
} finally {
  await browser.close()
  server.kill()
}
