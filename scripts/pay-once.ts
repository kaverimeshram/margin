// One paid call with a method and body, for inspecting a seller's answer: npx tsx scripts/pay-once.ts <url> [json-body]  (HEDERA_TESTNET_* account)
import { pay } from '../src/x402'

const [url, body] = process.argv.slice(2)
pay(url, { network: 'testnet', method: body ? 'POST' : 'GET', body, headers: body ? { 'content-type': 'application/json' } : undefined, maxUsd: 0.1 })
  .then((r) => console.log(JSON.stringify({ usd: r.usd, hashscan: r.hashscanUrl, body: r.body }).slice(0, 4000)))
  .catch((e) => {
    console.error(e.message)
    process.exit(1)
  })
