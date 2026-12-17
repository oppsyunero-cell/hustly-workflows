import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { join } from 'node:path'
import { request } from 'node:http'
import { createServer } from 'node:https'
import { inbox } from './inbox.js'
import { launchBrowser } from './launchBrowser.js'

// Match production: TLS terminates at a proxy that preserves Host and streams updates.
async function localProxy(t, tls) {
  const proxy = createServer(tls, (req, res) => {
    const upstream = request(
      {
        host: '127.0.0.1',
        port: 4422,
        path: req.url,
        method: req.method,
        headers: req.headers,
      },
      (reply) => {
        res.writeHead(reply.statusCode, reply.headers)
        reply.on('aborted', () => res.destroy())
        reply.pipe(res)
      },
    )
    upstream.on('error', () => res.destroy())
    res.on('close', () => upstream.destroy())
    req.pipe(upstream)
  })
  proxy.listen(0, '127.0.0.1')
  await once(proxy, 'listening')
  t.after(() => proxy.close())
  return 'https://127.0.0.1:' + proxy.address().port
}
const button = (p, name) => p.getByRole('button', { name, exact: true })
const click = (p, name) => button(p, name).click()
const dialog = (p) => p.getByRole('dialog')
const confirm = async (p, name) => {
  await click(p, name)
  await click(p.getByRole('alertdialog'), name)
}
const title = 'Accessible Cities Challenge'
const registration = (p) => p.getByText(/Registered · #/)
const future = (days) =>
  new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)

test(
  'Email signup to live rosters, team receipts, submission, solo entry and restart',
  { timeout: 90000 },
  async (t) => {
    const mail = await inbox(t)
    const origin = await localProxy(t, mail.tls)
    const errors = []
    const browser = await launchBrowser()
    let server
    async function start() {
      server = spawn(process.execPath, ['server.js'], {
        stdio: ['ignore', 'pipe', 'inherit'],
        env: {
          ...process.env,
          ...mail.env,
          NODE_ENV: 'production',
          PORT: '4422',
          HOST: '127.0.0.1',
          APP_ORIGIN: origin,
          DB_PATH: join(mail.temp, 'db', 'verified.sqlite'),
          AI_MODE: 'simulated',
          SEED_DEMO: '',
          PUBLIC_DEMO: '',
          SMTP_USER: '',
          SMTP_PASS: '',
        },
      })
      await Promise.race([
        once(server.stdout, 'data'),
        once(server, 'exit').then(() => {
          throw Error('Server startup failed')
        }),
      ])
    }
    async function stop() {
      if (server?.exitCode === null && server.signalCode === null) {
        server.kill()
        await once(server, 'exit')
      }
    }
    async function page(width = 1250) {
      const p = await browser.newPage({
        viewport: { width, height: 850 },
        ignoreHTTPSErrors: true,
      })
      p.setDefaultTimeout(6500)
      p.on('pageerror', (err) => errors.push(err.message))
      await p.goto(origin)
      await button(p, 'Get started').waitFor()
      return p
    }
    async function verify(p, name, { reload = false, returning = false } = {}) {
      const email = name.toLowerCase() + '@example.test'
      await p.getByLabel('Email address').fill(email)
      await click(p, 'Email me a code')
      await p.getByLabel('Verification code').waitFor()
      assert.equal(await p.getByText(/Test code/).count(), 0)
      const code = mail.messages.get(email).match(/Enter (\d{6})/)[1]
      if (reload) {
        await p.reload()
        await p.getByLabel('Verification code').waitFor()
        const saved = await p.evaluate(() =>
          JSON.parse(sessionStorage.getItem('hustly-sign-in')),
        )
        assert.equal(saved.preview, undefined)
        assert.equal(saved.code, undefined)
      }
      await p.getByLabel('Verification code').fill(code)
      await click(p, 'Verify and continue')
      if (!returning) {
        if (reload) {
          await p.getByLabel('Display name').waitFor()
          await p.reload()
        }
        await p.getByLabel('Display name').fill(name)
        await click(p, 'Continue')
      }
      await p.locator('.account').waitFor()
      const session = (await p.context().cookies()).find(
        (c) => c.name === 'hustly',
      )
      assert.ok(session?.httpOnly && session.secure)
    }
    try {
      await start()
      const host = await page()
      assert.equal(await host.locator('article').count(), 0)
      await click(host, 'Get started')
      await verify(host, 'Host')
      await click(host, 'My account')
      await host.getByLabel('Design', { exact: true }).check()
      await click(host, 'Save preferences')
      await dialog(host).waitFor({ state: 'hidden' })
      await click(host, 'Organize')
      await click(host, 'New competition')
      await host
        .getByLabel('Competition brief')
        .fill(
          title +
            '\nMake parks easier to access. Teams of 1-4 students. Online.',
        )
      await click(host, 'Draft with AI')
      await host.getByLabel('Host', { exact: true }).fill('Design Club')
      await host.getByLabel('Minimum team size').fill('1')
      await host.getByLabel('Maximum team size').fill('4')
      await host.getByLabel('Registration deadline').fill(future(5))
      await host.getByLabel('Submission deadline').fill(future(10))
      await click(host, 'Save')
      await confirm(host, 'Publish')
      await host.getByText('No registrations yet').waitFor()
      const [lead, invited, applicant, other] = await Promise.all([
        page(),
        page(390),
        page(360),
        page(),
      ])
      await click(lead, title)
      await click(lead, 'Create team')
      await verify(lead, 'Mira', { reload: true })
      await lead.getByLabel('Team name').fill('Studio A')
      await lead.getByRole('checkbox').check()
      await click(lead, 'Create team')
      const code = await lead.locator('.note b').innerText()
      await click(invited, title)
      await click(invited, 'Join a team')
      await verify(invited, 'Minh')
      await invited.getByLabel('Invite code').fill(code)
      await click(invited, 'Join with code')
      await invited.getByText('Your captain will register the team.').waitFor()
      await click(applicant, title)
      await click(applicant, 'Join a team')
      await verify(applicant, 'Linh')
      await click(applicant, 'Request to join')
      await applicant.getByText(/Request pending · Studio A/).waitFor()
      await click(lead, 'Accept')
      await applicant
        .getByText('Your captain will register the team.')
        .waitFor()
      await click(applicant, 'Close')
      await click(applicant, 'My events')
      await applicant.getByText('No registrations yet').waitFor()
      await click(other, 'My events')
      await verify(other, 'An')
      await other.getByText('No registrations yet').waitFor()
      assert.ok(await host.getByText('No registrations yet').isVisible())
      await confirm(lead, 'Register team')
      const receipt = await registration(lead).innerText()
      // No reload, navigation or focus event on the receiving pages.
      assert.equal(await registration(invited).innerText(), receipt)
      await button(applicant, title).waitFor()
      await click(applicant, title)
      assert.equal(await registration(applicant).innerText(), receipt)
      assert.equal(await button(invited, 'Submit project').count(), 0)
      assert.equal(await button(invited, 'Leave team').count(), 0)
      assert.ok(await other.getByText('No registrations yet').isVisible())
      const roster = host.getByRole('region', { name: 'Registration roster' })
      await roster.getByText('Studio A', { exact: true }).waitFor()
      for (const name of ['Mira', 'Minh', 'Linh'])
        assert.ok((await roster.innerText()).includes(name))
      assert.ok((await roster.innerText()).includes('Captain'))
      assert.ok(!(await roster.innerText()).includes('@example.test'))
      await host
        .getByText('Awaiting submission', { exact: true })
        .first()
        .waitFor()
      await click(lead, 'Submit project')
      await lead.getByLabel('Project URL').fill('https://example.test/park')
      await lead
        .getByLabel('Pitch', { exact: true })
        .fill('Our map lists accessible routes through the city parks.')
      await click(lead, 'Submit project link')
      await invited.getByText('Project submitted').waitFor()
      await roster
        .getByRole('article')
        .getByText('Submitted', { exact: true })
        .waitFor()
      await click(other, 'Explore')
      await click(other, title)
      await confirm(other, 'Register solo')
      assert.notEqual(await registration(other).innerText(), receipt)
      await roster.getByText('An', { exact: true }).first().waitFor()
      assert.deepEqual(await roster.locator('dd').allTextContents(), [
        '1',
        '1',
        '4',
        '1',
      ])
      await host.getByLabel('Filter submissions').selectOption('missing')
      assert.equal(
        await roster.getByText('Studio A', { exact: true }).count(),
        0,
      )
      await host.getByLabel('Filter submissions').selectOption('all')
      await click(host, 'Submissions')
      assert.equal(
        await host
          .getByRole('link', { name: 'View project' })
          .getAttribute('href'),
        'https://example.test/park',
      )
      assert.equal(await button(host, 'Add sample submissions').count(), 0)
      await click(host, 'Registrations')
      await host.setViewportSize({ width: 375, height: 850 })
      assert.equal(await host.evaluate(() => document.body.scrollWidth), 375)
      await host.getByLabel('Search registrations').fill('Minh')
      assert.equal(await roster.getByText('An', { exact: true }).count(), 0)
      assert.ok(await roster.getByText('Studio A', { exact: true }).isVisible())
      await host.getByLabel('Search registrations').fill('')
      await click(host, 'All competitions')
      await host
        .getByText('2 registrations · 4 participants · 1 submission')
        .waitFor()
      await click(other, 'View in My events')
      await button(other, title).waitFor()
      assert.equal(await other.locator('article').count(), 1)
      await click(other, 'Organize')
      await other.getByText('No competitions yet').waitFor()
      await stop()
      await start()
      await host.reload()
      await click(host, 'Organize')
      await host
        .getByText('2 registrations · 4 participants · 1 submission')
        .click()
      await roster.getByText('Studio A', { exact: true }).waitFor()
      await invited.reload()
      await click(invited, 'My events')
      await click(invited, title)
      assert.equal(await registration(invited).innerText(), receipt)
      await click(invited, 'Close')
      await click(invited, 'My account')
      await click(invited, 'Sign out')
      await click(invited, 'My events')
      await verify(invited, 'Minh', { returning: true })
      await click(invited, title)
      assert.equal(await registration(invited).innerText(), receipt)
      assert.ok(
        await dialog(invited).getByText('Project submitted').isVisible(),
      )
      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
      await stop()
    }
  },
)
