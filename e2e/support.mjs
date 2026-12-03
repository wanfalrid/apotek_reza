import { mkdirSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

/** Chrome or Chromium already installed on the machine (playwright-core downloads no browser). */
export const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'

/** Image used for prescription uploads, product photos, chat photos and delivery proof. */
export const FIXTURE = join(here, 'fixtures', 'gambar-uji.png')

/** Screenshots go to e2e/output/<script name>/. */
export function prepareOutput(scriptUrl) {
  const dir = join(here, 'output', basename(fileURLToPath(scriptUrl), '.mjs'))
  mkdirSync(dir, { recursive: true })
  return dir
}
