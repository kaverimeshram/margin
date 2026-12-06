// Margin's memory is its HCS ledger: price inputs, the cached brief and the spend caps are all read back from the topic.
import { readTopic, type Stored } from './ledger'
import { need } from './env'
import { tokenBalance } from './balances'
import { USDC_TESTNET } from './x402'
import { decide, type PriceOut } from './pricing'

export const NETWORK = 'testnet' as const
export const BRIEF_TTL_MS = 10 * 60_000
export const BRIEF_COST_CAP_USD = 0.05
export const DAILY_CAP_USD = 1
/** cost of one brief before any history exists: the sum of the suppliers' list prices */
export const DEFAULT_BRIEF_COST_USD = 0.0305

/** accounts that belong to the team: a sale from one of these is rehearsal, never revenue */
export function ourAccounts(): Set<string> {
  const base = ['0.0.10855086', '0.0.11741433', '0.0.11757504', process.env.HEDERA_TESTNET_ACCOUNT_ID, process.env.BUYER_TESTNET_ACCOUNT_ID]
  return new Set([...base, ...(process.env.OUR_ACCOUNTS ?? '').split(',')].map((s) => s?.trim()).filter(Boolean) as string[])
}

export const topicId = () => need('LEDGER_TESTNET_TOPIC_ID')

let rowsCache: { at: number; rows: Stored[] } | null = null
export async function rows(maxAgeMs = 10_000): Promise<Stored[]> {
  if (rowsCache && Date.now() - rowsCache.at < maxAgeMs) return rowsCache.rows
  const r = await readTopic(topicId(), NETWORK)
  rowsCache = { at: Date.now(), rows: r }
  return r
}
export const invalidateRows = () => (rowsCache = null)

const t = (r: Stored) => Date.parse(r.ts)

export function avgBriefCost(all: Stored[]): number {
  const byBrief = new Map<string, number>()
  for (const { e } of all) {
    if (e.k === 'buy') byBrief.set(e.brief, (byBrief.get(e.brief) ?? 0) + e.usd)
    else if (e.k === 'cost' && e.note) byBrief.set(e.note, (byBrief.get(e.note) ?? 0) + e.usd)
  }
  const last = [...byBrief.values()].filter((v) => v > 0).slice(-5)
  return last.length ? last.reduce((a, b) => a + b, 0) / last.length : DEFAULT_BRIEF_COST_USD
}

export function spentLast24h(all: Stored[], now = Date.now()): number {
  return all.reduce((s, r) => (r.e.k === 'buy' && now - t(r) < 86_400_000 ? s + r.e.usd : s), 0)
}

export interface Market extends PriceOut {
  avgCostUsd: number
  usdcBalanceUsd: number
  salesLastHour: number
  salesLast6h: number
  lastPriceUsd: number | null
  /** action of the newest decision line, to avoid repeating conserve, shutdown or resume lines */
  lastAction: string | null
  spent24hUsd: number
}

export async function market(now = Date.now()): Promise<Market> {
  const all = await rows()
  const bal = Number(await tokenBalance(need('HEDERA_TESTNET_ACCOUNT_ID'), USDC_TESTNET, NETWORK)) / 1e6
  const sales = all.filter((r) => r.e.k === 'sale')
  const avgCostUsd = avgBriefCost(all)
  const salesLastHour = sales.filter((r) => now - t(r) < 3_600_000).length
  const salesLast6h = sales.filter((r) => now - t(r) < 6 * 3_600_000).length
  const d = decide({ avgCostUsd, salesLastHour, salesLast6h, usdcBalanceUsd: bal })
  const decisions = all.flatMap((r) => (r.e.k === 'decision' ? [r.e] : []))
  const lastPrice = [...decisions].reverse().find((e) => e.action === 'price')
  const lastMode = [...decisions].reverse().find((e) => e.action !== 'price')
  return { ...d, avgCostUsd, usdcBalanceUsd: bal, salesLastHour, salesLast6h, lastPriceUsd: lastPrice?.priceUsd ?? null, lastAction: lastMode?.action ?? null, spent24hUsd: spentLast24h(all, now) }
}
