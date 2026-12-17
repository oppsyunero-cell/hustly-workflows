import { chromium } from 'playwright-core'
import { existsSync } from 'node:fs'

export function launchBrowser() {
  const executablePath =
    process.env.CHROME_PATH ||
    (existsSync('/usr/bin/chromium') && '/usr/bin/chromium')
  return chromium.launch(
    executablePath ? { executablePath } : { channel: 'chrome' },
  )
}
