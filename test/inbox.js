import { writeFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { SMTPServer } from 'smtp-server'
import assert from 'node:assert/strict'

// Local STARTTLS fixture. The browser must use the delivered code.
export async function inbox(t) {
  const { generate } = await import('selfsigned')
  const temp = mkdtempSync(join(tmpdir(), 'hustly-mail-'))
  const key = join(temp, 'key.pem'),
    cert = join(temp, 'cert.pem')
  t.after(() => rmSync(temp, { force: true, recursive: true }))
  const pair = await generate([{ name: 'commonName', value: 'localhost' }], {
    keySize: 2048,
    extensions: [
      { name: 'basicConstraints', cA: true },
      {
        name: 'subjectAltName',
        altNames: [
          { type: 2, value: 'localhost' },
          { type: 7, ip: '127.0.0.1' },
        ],
      },
    ],
  })
  writeFileSync(key, pair.private)
  writeFileSync(cert, pair.cert)
  const messages = new Map()
  const server = new SMTPServer({
    key: readFileSync(key),
    cert: readFileSync(cert),
    disabledCommands: ['AUTH'],
    hideSTARTTLS: false,
    disableReverseLookup: true,
    onData(stream, session, cb) {
      assert.ok(session.secure)
      const recipient = session.envelope.rcptTo[0].address
      let message = ''
      stream.on('data', (chunk) => (message += chunk))
      stream.on('end', () => {
        messages.set(recipient, message)
        cb()
      })
    },
  })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  t.after(() => server.close())
  return {
    temp,
    tls: { key: pair.private, cert: pair.cert },
    messages,
    env: {
      SMTP_HOST: '127.0.0.1',
      SMTP_PORT: String(server.server.address().port),
      MAIL_FROM: 'test@hustly.example',
      NODE_EXTRA_CA_CERTS: cert,
    },
  }
}
