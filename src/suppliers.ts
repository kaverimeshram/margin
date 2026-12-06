// Supplier table: every row is a live x402 seller on Hedera that Margin pays for one section of a brief.
import { pay, HBAR, type PayResult } from './x402'
import { NETWORK, USDC, marginAccount } from './net'
import { mirrorFor } from './env'
import { tokenBalance } from './balances'
import { parsePrice, parseSignal, paid } from './inputs'
import type { Paid } from './types'

export interface Supplier<T = any> {
  id: string
  /** networks on which this seller answers 402 */
  nets: ('testnet' | 'mainnet')[]
  section: string
  url: (token: string) => string
  method?: 'GET' | 'POST'
  body?: (token: string) => string
  maxUsd: number
  /** tinybar cap when the seller also quotes HBAR, used only when USDC is short */
  hbarMax?: bigint
  parse: (body: unknown) => T
}

const obj = (body: unknown): any => {
  const b: any = typeof body === 'string' ? JSON.parse(body) : body
  return b?.answer ?? b?.data ?? b?.result ?? b
}
const num = (v: unknown, what: string): number => {
  const n = Number(v)
  if (!isFinite(n)) throw new Error(`seller returned no ${what}`)
  return n
}

const ALL: Supplier[] = [
  {
    id: 'bunker',
    nets: ['testnet'],
    section: 'tokenRisk',
    url: (t) => `https://bunker-delta-two.vercel.app/api/x402/check?target=${encodeURIComponent(t)}`,
    maxUsd: 0.012,
    parse: (b) => {
      const a = obj(b)
      const grade = String(a?.grade ?? a?.report?.grade ?? '')
      if (!/^[A-F][+-]?$/.test(grade)) throw new Error(`seller returned no grade: ${JSON.stringify(b).slice(0, 160)}`)
      const findings = (a?.findings ?? a?.report?.findings ?? []) as any[]
      return { grade, score: a?.score ?? null, findings: findings.slice(0, 3).map((f) => String(f?.title ?? f?.message ?? f?.id ?? f).slice(0, 90)) }
    },
  },
  {
    id: 'pqm',
    nets: ['testnet'],
    section: 'poolStress',
    url: () => 'https://pqm-agent.jayden-3af.workers.dev/signal/HBAR-USDC',
    maxUsd: 0.012,
    hbarMax: 12_000_000n,
    parse: (b) => {
      const a = obj(b)
      if (typeof a?.mode !== 'string') throw new Error(`seller returned no mode: ${JSON.stringify(b).slice(0, 160)}`)
      return { mode: a.mode, volatilityPerHour: a.volatilityPerHour ?? a.volatility ?? null, deviation: a.deviation ?? null, poolPrice: a.poolPrice ?? null }
    },
  },
  { id: 'vouch-price', nets: ['testnet', 'mainnet'], section: 'price', url: () => 'https://usevouch.fly.dev/v1/price?pair=HBAR-USDC', maxUsd: 0.005, parse: (b) => ({ hbarUsd: parsePrice(b) }) },
  { id: 'vouch-signal', nets: ['testnet', 'mainnet'], section: 'news', url: () => 'https://usevouch.fly.dev/v1/signal?asset=HBAR', maxUsd: 0.005, parse: (b) => parseSignal(b) },
  {
    id: 'copay-divergence',
    nets: ['testnet'],
    section: 'divergence',
    url: () => 'https://copay-testnet.akuti.xyz/v1/r/spread-agent-signal-divergence',
    maxUsd: 0.003,
    parse: (b) => {
      const a = obj(b)
      const list: any[] = Array.isArray(a?.signals) ? a.signals : Array.isArray(a) ? a : [a]
      const first = list.find((s) => s?.pair === 'ETH/USD') ?? list[0]
      const bps = Number(first?.divergenceBps)
      if (!isFinite(bps)) throw new Error(`seller returned no divergence: ${JSON.stringify(b).slice(0, 200)}`)
      return { bps, confidence: first?.confidence ?? null, pair: first?.pair ?? 'ETH/USD' }
    },
  },
  {
    id: 'sealcell',
    nets: ['testnet'],
    section: 'oracles',
    url: () => 'https://copay-testnet.akuti.xyz/v1/r/sealcell-hedera-defi-snapshot',
    method: 'POST',
    body: () => '{}',
    maxUsd: 0.026,
    parse: (b) => {
      const f = obj(b)?.facts
      const gap = Number(f?.oracleGap?.bps)
      if (!isFinite(gap)) throw new Error(`seller returned no oracle gap: ${JSON.stringify(b).slice(0, 200)}`)
      return { oracleGapBps: gap, chainlinkUsd: Number(f.chainlinkHbarUsd?.usd), chainlinkAgeSec: Number(f.chainlinkHbarUsd?.ageSeconds), supraUsd: Number(f.supraHbarUsd?.usd), v1v2GapBps: Number(f.v1VsV2?.gapBps) }
    },
  },
]

export const SUPPLIERS = ALL.filter((s) => s.nets.includes(NETWORK))

export const WRITER = {
  id: 'rhizo',
  url: 'https://api.rhizo.reza.dev/v1/chat/completions',
  model: 'nvidia/nemotron-3.5-bolt',
  maxUsd: 0.005,
  hbarMax: 7_000_000n,
}

let hbarUsdCache = { v: 0, at: 0 }
/** USD per HBAR from the mirror node exchange rate. */
export async function hbarUsd(): Promise<number> {
  if (Date.now() - hbarUsdCache.at < 300_000 && hbarUsdCache.v) return hbarUsdCache.v
  const r = await fetch(mirrorFor(NETWORK) + '/api/v1/network/exchangerate')
  if (!r.ok) throw new Error(`exchangerate ${r.status}`)
  const j: any = await r.json()
  hbarUsdCache = { v: j.current_rate.cent_equivalent / j.current_rate.hbar_equivalent / 100, at: Date.now() }
  return hbarUsdCache.v
}

/** Pay a supplier in USDC, or in HBAR when the account is short of USDC and the row allows it. usd is always filled. */
export async function buy(url: string, o: { method?: string; body?: string; maxUsd: number; hbarMax?: bigint }): Promise<PayResult & { usd: number }> {
  const usdc = await tokenBalance(marginAccount(), USDC, NETWORK)
  const useUsdc = usdc >= BigInt(Math.ceil(o.maxUsd * 1e6)) || !o.hbarMax
  const r = await pay(url, {
    network: NETWORK,
    method: o.method,
    body: o.body,
    headers: o.body ? { 'content-type': 'application/json' } : undefined,
    asset: useUsdc ? 'USDC' : 'HBAR',
    maxUsd: o.maxUsd,
    maxAmount: o.hbarMax,
  })
  const usd = r.usd ?? (r.asset === HBAR ? (Number(r.amountPaid) / 1e8) * (await hbarUsd()) : 0)
  return { ...r, usd }
}

export const paidParse = <T>(r: PayResult & { usd: number }, parse: (b: unknown) => T): Paid<T> => paid({ ...r }, parse)
