// Unpaid probe of x402 sellers on a Hedera network: prints each Hedera payment option and USD price.
// npx tsx scripts/probe.ts <url> [json-body]   (a body makes it a POST)
import { probe, usdPrice } from '../src/x402'

const [url, body] = process.argv.slice(2)
probe(url, { network: process.env.HEDERA_NETWORK === 'mainnet' ? 'mainnet' : 'testnet', method: body ? 'POST' : undefined, body: body || undefined, headers: { 'content-type': 'application/json' } })
  .then((p) => {
    console.log(JSON.stringify({ resource: p.resource, extensions: Object.keys(p.raw.extensions ?? {}), options: p.hedera.map((r) => ({ asset: r.asset, amount: r.amount, usd: usdPrice(r), payTo: r.payTo })) }))
  })
  .catch((e) => console.log('ERR', e.message))
