import 'dotenv/config'
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import type { Network } from './types'

export function need(name: string): string {
  const v = process.env[name]
  if (!v) throw new Error(`missing env var ${name} (set it in .env)`)
  return v
}

export const env = {
  accountId: () => need('HEDERA_ACCOUNT_ID'),
  privateKey: () => need('HEDERA_PRIVATE_KEY'),
  keyType: () => process.env.HEDERA_KEY_TYPE || '',
  network: () => process.env.HEDERA_NETWORK || 'mainnet',
}

/** fetch with retry on 429/5xx, for the public mirror node's rate limit */
export async function rfetch(url: string, init?: RequestInit, tries = 6): Promise<Response> {
  let last: Response | undefined
  for (let i = 0; i < tries; i++) {
    last = await fetch(url, init)
    if (last.status !== 429 && last.status < 500) return last
    await new Promise((r) => setTimeout(r, 400 * 2 ** i))
  }
  return last!
}

/** Set keys in the repo's .env (mode 600) and in process.env. Values only, never printed. */
export function setEnv(kv: Record<string, string>) {
  const path = new URL('../.env', import.meta.url).pathname
  let text = existsSync(path) ? readFileSync(path, 'utf8') : ''
  for (const [k, v] of Object.entries(kv)) {
    const re = new RegExp(`^${k}=.*$`, 'm')
    text = re.test(text) ? text.replace(re, () => `${k}=${v}`) : text + (text && !text.endsWith('\n') ? '\n' : '') + `${k}=${v}\n`
    process.env[k] = v
  }
  writeFileSync(path, text, { mode: 0o600 })
  chmodSync(path, 0o600)
}

export const MIRROR = 'https://mainnet.mirrornode.hedera.com'
export const TESTNET_MIRROR = 'https://testnet.mirrornode.hedera.com'
export const mirrorFor = (network: Network = 'mainnet') => (network === 'testnet' ? TESTNET_MIRROR : MIRROR)
