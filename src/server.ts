// Margin's paid endpoint: GET /api/brief?token=0.0.x settles on Hedera through x402 (Blocky402) and
// returns the composed brief with its cost basis. The price is read from the ledger on every quote.
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { paymentMiddleware } from '@x402/hono'
import { x402ResourceServer, HTTPFacilitatorClient } from '@x402/core/server'
import { ExactHederaScheme } from '@x402/hedera/exact/server'
import { bazaarResourceServerExtension, declareDiscoveryExtension } from '@x402/extensions/bazaar'
import { openLedger } from './ledger'
import { hashscanTx } from './x402'
import { USDC, X402_NETWORK, DEFAULT_TOKEN } from './net'
import { getBrief, marginAccount } from './brief'
import { NETWORK, market, ourAccounts, invalidateRows, type Market } from './state'
import { hbarUsd } from './suppliers'
import { FACILITATOR, agentCard, ucpProfile } from './profile'

const tokenOf = (url: string) => {
  const t = new URL(url).searchParams.get('token') ?? DEFAULT_TOKEN
  if (!/^0\.0\.\d{1,10}$/.test(t)) throw Object.assign(new Error(`token must be an HTS token id like ${DEFAULT_TOKEN}`), { status: 400 })
  return t
}

let quoteCache: { at: number; m: Market } | null = null
async function quote(): Promise<Market> {
  if (quoteCache && Date.now() - quoteCache.at < 20_000) return quoteCache.m
  const m = await market()
  quoteCache = { at: Date.now(), m }
  const want = m.mode === 'conserve' ? 'conserve' : m.mode === 'paused' ? 'shutdown' : m.lastAction === 'conserve' || m.lastAction === 'shutdown' ? 'resume' : null
  if (m.lastPriceUsd !== m.priceUsd || (want && want !== m.lastAction)) {
    const led = await openLedger(NETWORK)
    try {
      if (m.lastPriceUsd !== m.priceUsd) await led.append({ k: 'decision', action: 'price', priceUsd: m.priceUsd, reason: m.reason })
      if (want && want !== m.lastAction) await led.append({ k: 'decision', action: want, reason: m.reason })
    } finally {
      await led.close()
    }
    invalidateRows()
  }
  return m
}

const usdcPrice = async () => ({ amount: String(Math.round((await quote()).priceUsd * 1e6)), asset: USDC, extra: {} })
const hbarPrice = async () => {
  const usd = (await quote()).priceUsd
  return { amount: String(Math.round((usd / (await hbarUsd())) * 1e8)), asset: '0.0.0', extra: { usdAtomic: String(Math.round(usd * 1e6)) } }
}

// a real brief served by this endpoint (fcf92e36, 2026-12-06), abbreviated
const outputExample = {
  id: 'fcf92e36',
  token: '0.0.5449',
  verdicts: [
    { item: 'Token risk', call: 'AVOID', why: 'grade D: One ED25519 key can change or delete the token' },
    { item: 'Pool stress', call: 'CAUTION', why: 'pool mode volatile, deviation 0.00389' },
    { item: 'Cross-venue divergence', call: 'BUY', why: '12.7 bps on ETH/USD' },
    { item: 'Oracles', call: 'CAUTION', why: 'Chainlink vs Supra gap 97 bps, Chainlink 114s old' },
  ],
  costBasis: { totalUsd: 0.053491, buys: [{ supplier: 'sealcell', usd: 0.023, hashscan: 'https://hashscan.io/testnet/transaction/0.0.7162784-1796556858-874966602' }] },
}

export function buildApp() {
  const app = new Hono()
  const payTo = marginAccount()

  // a browser agent pays through preflight: expose the x402 headers and allow the signature header
  app.use('*', cors({ origin: '*', allowMethods: ['GET', 'OPTIONS'], allowHeaders: ['payment-signature', 'x-payment', 'content-type'], exposeHeaders: ['payment-required', 'payment-response', 'x-payment-response'] }))

  app.get('/.well-known/ucp', (c) => c.json(ucpProfile(new URL(c.req.url).origin)))
  app.get('/.well-known/agent-card.json', (c) => c.json(agentCard(new URL(c.req.url).origin)))
  app.get('/api/health', async (c) => c.json({ ok: true, ...(await quote()) }))

  // before payment: refuse to quote while paused or while conserving with a cold cache, so nobody pays for nothing
  app.use('/api/brief', async (c, next) => {
    let token: string
    try {
      token = tokenOf(c.req.url)
    } catch (e: any) {
      return c.json({ error: e.message }, 400)
    }
    const m = await quote()
    if (m.priceUsd <= m.avgCostUsd) return c.json({ error: 'margin guard', reason: `price $${m.priceUsd} does not clear cost $${m.avgCostUsd.toFixed(4)}` }, 503)
    if (m.mode === 'paused') return c.json({ error: 'paused', reason: m.reason }, 503)
    if (m.mode === 'conserve') {
      try {
        await getBrief(token, { cachedOnly: true })
      } catch {
        return c.json({ error: 'conserving', reason: m.reason }, 503)
      }
    }
    return next()
  })

  const server = new x402ResourceServer(new HTTPFacilitatorClient({ url: FACILITATOR }))
  server.register(X402_NETWORK, new ExactHederaScheme())
  server.registerExtension(bazaarResourceServerExtension)
  server.onAfterSettle(async (ctx: any) => {
    const res = ctx.result
    if (!res?.success) return
    const req = ctx.requirements
    const usd = req.asset === USDC ? Number(req.amount) / 1e6 : Number(req.extra?.usdAtomic ?? 0) / 1e6
    let meta: any = {}
    try {
      meta = JSON.parse(Buffer.from(ctx.transportContext?.responseBody ?? '').toString('utf8'))
    } catch {}
    const buyer = String(res.payer ?? '')
    const led = await openLedger(NETWORK)
    try {
      await led.append({
        k: 'sale',
        buyer,
        usd,
        asset: req.asset,
        amount: String(req.amount),
        tx: res.transaction,
        hashscan: hashscanTx(res.transaction, NETWORK),
        ours: ourAccounts().has(buyer),
        token: String(meta.token ?? ''),
        brief: String(meta.id ?? ''),
        cached: !!meta.cached,
      })
    } finally {
      await led.close()
    }
    invalidateRows()
    quoteCache = null
  })

  app.use(
    paymentMiddleware(
      {
        'GET /api/brief': {
          accepts: [
            { scheme: 'exact', network: X402_NETWORK, payTo, price: usdcPrice },
            { scheme: 'exact', network: X402_NETWORK, payTo, price: hbarPrice },
          ],
          description: 'Hedera DeFi risk brief: token risk, pool stress, price, news and cross-venue divergence, composed from live x402 sellers, with a BUY/CAUTION/AVOID call per item and the cost basis of every input.',
          mimeType: 'application/json',
          serviceName: 'Margin',
          tags: ['hedera', 'defi', 'risk', 'brief', 'x402'],
          extensions: {
            ...declareDiscoveryExtension({
              input: { token: DEFAULT_TOKEN },
              inputSchema: { properties: { token: { type: 'string', description: 'HTS token id to assess, for example 0.0.456858' } } },
              output: { example: outputExample },
            }),
          },
        },
      },
      server,
    ),
  )

  app.get('/api/brief', async (c) => {
    try {
      const m = await quote()
      const doc = await getBrief(tokenOf(c.req.url), { cachedOnly: m.mode === 'conserve' })
      return c.json({ ...doc, price: { usd: m.priceUsd, reason: m.reason } })
    } catch (e: any) {
      return c.json({ error: String(e?.message ?? e) }, e?.status ?? 502)
    }
  })
  return app
}
