// Revenue, costs and marks from the HCS ledger topic, read back from the mirror node.
// npx tsx scripts/ledger-report.ts [mainnet|testnet]
import { readTopic, summarize, topicEnv } from '../src/ledger'
import type { Network } from '../src/types'

async function main() {
  const network = (process.argv[2] ?? 'mainnet') as Network
  const topic = process.env[topicEnv(network)]
  if (!topic) throw new Error(`${topicEnv(network)} is empty in .env`)
  const rows = await readTopic(topic, network)
  const s = summarize(rows)
  const usd = (n: number) => n.toFixed(4)
  console.log(`ledger ${topic} on ${network}: ${rows.length} lines, https://hashscan.io/${network}/topic/${topic}`)
  console.log(`sales                 ${s.sales} (${s.salesFromOthers} from other accounts)`)
  console.log(`revenue from others   ${usd(s.revenueUsd)} USD (own rehearsal sales ${usd(s.ourSalesUsd)} USD, not revenue)`)
  console.log(`supplier buys         ${s.buys}`)
  for (const [cat, v] of Object.entries(s.costByCat)) console.log(`cost ${cat.padEnd(16)} ${usd(v)} USD`)
  console.log(`cost total            ${usd(s.costUsd)} USD`)
  console.log(`margin                ${usd(s.marginUsd)} USD`)
  const counts: Record<string, number> = {}
  for (const r of rows) counts[r.e.k] = (counts[r.e.k] ?? 0) + 1
  console.log('lines by kind        ', JSON.stringify(counts))
}
main().catch((e) => {
  console.error(String(e?.message ?? e))
  process.exit(1)
})
