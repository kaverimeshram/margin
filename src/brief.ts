// Composes one Hedera DeFi risk brief from live x402 sellers, keeps the ledger honest, and resells the cached copy.
import { gzipSync, gunzipSync } from 'node:zlib'
import { randomBytes } from 'node:crypto'
import { openLedger } from './ledger'
import { SUPPLIERS, WRITER, buy, paidParse } from './suppliers'
import { BRIEF_COST_CAP_USD, BRIEF_TTL_MS, DAILY_CAP_USD, NETWORK, invalidateRows, market, rows } from './state'
import type { LedgerWriter } from './types'
import { need } from './env'

export type Call = 'BUY' | 'CAUTION' | 'AVOID'
export interface Verdict {
  item: string
  call: Call
  why: string
}
export interface BriefDoc {
  id: string
  token: string
  generatedAt: string
  cached: boolean
  text: string
  verdicts: Verdict[]
  data: Record<string, any>
  costBasis: { totalUsd: number; buys: { supplier: string; payTo: string; usd: number; tx: string; hashscan: string }[] }
  /** per section: which seller supplied it, what it cost, and the transaction that paid for it */
  sources: Record<string, { supplier: string; payTo: string; usd: number; tx: string; hashscan: string }>
  /** free external reference that is not a paid seller */
  anchor?: { source: string; url: string; saucerswapTvlUsd: number }
  /** sections left out because their supplier failed; nothing was charged for them unless a buy line says so */
  omitted?: { supplier: string; reason: string }[]
}

const mem = new Map<string, BriefDoc>()
const inflight = new Map<string, Promise<BriefDoc>>()

export function verdicts(data: Record<string, any>): Verdict[] {
  const v: Verdict[] = []
  const tr = data.tokenRisk
  if (tr) v.push({ item: 'Token risk', call: /^[AB]/.test(tr.grade) ? 'BUY' : /^C/.test(tr.grade) ? 'CAUTION' : 'AVOID', why: `grade ${tr.grade}${tr.findings?.[0] ? ': ' + tr.findings[0] : ''}` })
  const ps = data.poolStress
  if (ps) v.push({ item: 'Pool stress', call: ps.mode === 'calm' ? 'BUY' : ps.mode === 'pause' ? 'AVOID' : 'CAUTION', why: `pool mode ${ps.mode}${ps.deviation != null ? ', deviation ' + Number(ps.deviation).toFixed(5) : ''}` })
  const n = data.news
  if (n) v.push({ item: 'News', call: /bull|pos/.test(n.stance) ? 'BUY' : /bear|neg/.test(n.stance) ? 'AVOID' : 'CAUTION', why: `${n.stance} at ${Number(n.confidence).toFixed(2)} confidence${data.price ? ', HBAR $' + Number(data.price.hbarUsd).toFixed(4) : ''}` })
  const dv = data.divergence
  if (dv) v.push({ item: 'Cross-venue divergence', call: Math.abs(dv.bps) < 25 ? 'BUY' : Math.abs(dv.bps) < 100 ? 'CAUTION' : 'AVOID', why: `${dv.bps} bps on ${dv.pair}` })
  return v
}

const template = (vs: Verdict[]) => vs.map((v) => `${v.item}: ${v.call}. ${v.why}.`).join('\n')

async function write(data: Record<string, any>, vs: Verdict[], led: LedgerWriter, briefId: string, spend: (usd: number) => void, buys: BriefDoc['costBasis']['buys']): Promise<string> {
  try {
    const r = await buy(WRITER.url, {
      method: 'POST',
      maxUsd: WRITER.maxUsd,
      hbarMax: WRITER.hbarMax,
      body: JSON.stringify({
        model: WRITER.model,
        max_tokens: 400,
        temperature: 0.2,
        messages: [
          { role: 'system', content: 'You write terse Hedera DeFi risk briefs for fund analysts. Max 100 words. One line per item formatted exactly "<Item>: <CALL>. <reason>" with no "Item:" prefix, then one closing sentence. Use the given calls exactly. No preamble.' },
          { role: 'user', content: JSON.stringify({ token: data.token, calls: vs, data }) },
        ],
      }),
    })
    spend(r.usd)
    await led.append({ k: 'buy', supplier: 'writer:rhizo', payTo: r.payTo, usd: r.usd, asset: r.asset, tx: r.paymentTxId, hashscan: r.hashscanUrl, brief: briefId })
    buys.push({ supplier: 'writer:rhizo', payTo: r.payTo, usd: r.usd, tx: r.paymentTxId, hashscan: r.hashscanUrl })
    const b: any = r.body
    const text = String(b?.choices?.[0]?.message?.content ?? '').trim()
    if (text.length < 20) throw new Error('writer returned no text')
    return text
  } catch (e) {
    const paidTx = (e as any).result?.paymentTxId
    if (paidTx) await led.append({ k: 'cost', cat: 'inference', usd: WRITER.maxUsd, tx: paidTx, note: briefId })
    return template(vs)
  }
}

export function pack(doc: Pick<BriefDoc, 'text' | 'data'>): string {
  let text = doc.text
  for (;;) {
    const z = gzipSync(JSON.stringify({ text, data: doc.data })).toString('base64')
    if (z.length < 640 || text.length < 120) return z
    text = text.slice(0, Math.floor(text.length * 0.85))
  }
}

export async function fromLedger(token: string, anyAge: boolean): Promise<BriefDoc | null> {
  const all = await rows(5_000)
  const hit = [...all].reverse().find((r) => r.e.k === 'brief' && r.e.token === token && (anyAge || Date.now() - Date.parse(r.ts) < BRIEF_TTL_MS))
  if (!hit || hit.e.k !== 'brief') return null
  const he = hit.e
  const z = JSON.parse(gunzipSync(Buffer.from(he.z, 'base64')).toString('utf8'))
  const buys = all.flatMap((r) => (r.e.k === 'buy' && r.e.brief === he.id ? [{ supplier: r.e.supplier, payTo: r.e.payTo, usd: r.e.usd, tx: r.e.tx, hashscan: r.e.hashscan }] : []))
  return { id: he.id, token, generatedAt: hit.ts, cached: true, text: z.text, verdicts: verdicts(z.data), data: z.data, costBasis: { totalUsd: he.costUsd, buys }, sources: sourcesFrom(buys), anchor: z.data?.anchor }
}

async function defillama(): Promise<BriefDoc['anchor']> {
  try {
    const r = await fetch('https://api.llama.fi/tvl/saucerswap', { signal: AbortSignal.timeout(5000) })
    const v = Number(await r.text())
    return r.ok && v > 0 ? { source: 'DefiLlama', url: 'https://defillama.com/protocol/saucerswap', saucerswapTvlUsd: Math.round(v) } : undefined
  } catch {
    return undefined
  }
}

const sourcesFrom = (buys: BriefDoc['costBasis']['buys']): BriefDoc['sources'] => {
  const sec = Object.fromEntries(SUPPLIERS.map((s) => [s.id, s.section]))
  return Object.fromEntries(buys.filter((x) => sec[x.supplier]).map((x) => [sec[x.supplier], x]))
}

async function compose(token: string, led: LedgerWriter): Promise<BriefDoc> {
  const id = randomBytes(4).toString('hex')
  const m = await market()
  const room = Math.min(BRIEF_COST_CAP_USD, DAILY_CAP_USD - m.spent24hUsd)
  let reserved = 0
  const held = new Set((process.env.SKIP_SUPPLIERS ?? '').split(',').map((s) => s.trim()).filter(Boolean))
  const plan = SUPPLIERS.filter((s) => !held.has(s.id)).filter((s) => (reserved + s.maxUsd <= room ? ((reserved += s.maxUsd), true) : false))
  for (const h of held) await led.append({ k: 'decision', action: 'skip', reason: `${h} held by the operator for brief ${id}: not bought, not charged` })
  let spent = 0
  const spend = (u: number) => (spent += u)
  const buys: BriefDoc['costBasis']['buys'] = []
  const data: Record<string, any> = { token }
  const settled = await Promise.allSettled(
    plan.map(async (s) => {
      const r = await buy(s.url(token), { method: s.method, maxUsd: s.maxUsd, hbarMax: s.hbarMax })
      spend(r.usd)
      await led.append({ k: 'buy', supplier: s.id, payTo: r.payTo, usd: r.usd, asset: r.asset, tx: r.paymentTxId, hashscan: r.hashscanUrl, brief: id })
      buys.push({ supplier: s.id, payTo: r.payTo, usd: r.usd, tx: r.paymentTxId, hashscan: r.hashscanUrl })
      return { s, v: paidParse(r, s.parse).value }
    }),
  )
  const omitted: { supplier: string; reason: string }[] = []
  settled.forEach((x, i) => {
    if (x.status === 'fulfilled') data[x.value.s.section] = x.value.v
    else omitted.push({ supplier: plan[i].id, reason: String(x.reason?.message ?? x.reason).slice(0, 220) })
  })
  if (!buys.length) throw new Error('no supplier answered: nothing to sell')
  for (const o of omitted) await led.append({ k: 'decision', action: 'skip', reason: `${o.supplier} left out of brief ${id}: ${o.reason}`.slice(0, 300) })
  const anchor = await defillama()
  if (anchor) data.anchor = anchor
  const vs = verdicts(data)
  const text = await write(data, vs, led, id, spend, buys)
  const hcs = Number(((await led.append({ k: 'brief', id, token, z: pack({ text, data }), costUsd: Number(spent.toFixed(6)), sections: Object.keys(data).filter((k) => k !== 'token') })).feeUsd).toFixed(6))
  if (hcs > 0) await led.append({ k: 'cost', cat: 'hcs', usd: hcs, note: id })
  invalidateRows()
  return { id, token, generatedAt: new Date().toISOString(), cached: false, text, verdicts: vs, data, costBasis: { totalUsd: Number(spent.toFixed(6)), buys }, sources: sourcesFrom(buys), anchor, omitted }
}

/** Serve a brief: memory, then the ledger, then (unless conserving) a fresh purchase. One composition per token at a time. */
export async function getBrief(token: string, opts: { cachedOnly?: boolean } = {}): Promise<BriefDoc> {
  const m = mem.get(token)
  if (m && Date.now() - Date.parse(m.generatedAt) < BRIEF_TTL_MS) return { ...m, cached: true }
  const l = await fromLedger(token, !!opts.cachedOnly)
  if (l) return l
  if (opts.cachedOnly) throw Object.assign(new Error('conserving funds: no cached brief for this token'), { status: 503 })
  let p = inflight.get(token)
  if (!p) {
    p = (async () => {
      const led = await openLedger(NETWORK)
      try {
        const doc = await compose(token, led)
        mem.set(token, doc)
        return doc
      } finally {
        await led.close()
      }
    })().finally(() => inflight.delete(token))
    inflight.set(token, p)
  }
  return p
}

export const marginAccount = () => need('HEDERA_TESTNET_ACCOUNT_ID')
