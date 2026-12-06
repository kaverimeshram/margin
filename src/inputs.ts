// Vouch seller (usevouch.fly.dev) URLs and parsers, plus the paid() wrapper, copied from specialist/src/inputs.ts.
// Every call is a settled USDC payment confirmed on the mirror node before its answer is used.
import type { PayResult } from './x402'
import type { Paid } from './types'
export const PRICE_URL = 'https://usevouch.fly.dev/v1/price?pair=HBAR-USDC'
export const SIGNAL_URL = 'https://usevouch.fly.dev/v1/signal?asset=HBAR'
/** per call; the seller asks 0.0032 USDC */
export const MAX_USD = 0.01

export interface Signal {
  stance: string
  confidence: number
  status: string
}

/** The answer object of a Vouch response (top level, or under answer/data). */
const answer = (body: unknown): any => {
  const b: any = typeof body === 'string' ? JSON.parse(body) : body
  return b?.answer ?? b?.data ?? b
}

export function parsePrice(body: unknown): number {
  const a = answer(body)
  const px = Number(a?.price)
  if (!(px > 0) || !isFinite(px)) throw new Error(`seller returned no price: ${JSON.stringify(body).slice(0, 200)}`)
  if (a.status && a.status !== 'AGREED') throw new Error(`seller price sources did not agree (${a.status})`)
  return px
}

export function parseSignal(body: unknown): Signal {
  const a = answer(body)
  const confidence = Number(a?.confidence)
  if (typeof a?.stance !== 'string' || !(confidence >= 0 && confidence <= 1)) throw new Error(`seller returned no signal: ${JSON.stringify(body).slice(0, 200)}`)
  return { stance: a.stance.toLowerCase(), confidence, status: String(a.status ?? 'AGREED') }
}

/** A settled payment whose answer failed to parse still cost money: the error carries it as `paid` for the ledger. */
export function paid<T>(r: PayResult, parse: (body: unknown) => T): Paid<T> {
  const cost = { usd: r.usd ?? 0, tx: r.paymentTxId, hashscan: r.hashscanUrl, seller: r.payTo }
  try {
    return { value: parse(r.body), ...cost }
  } catch (e) {
    throw Object.assign(e as Error, { paid: cost })
  }
}

