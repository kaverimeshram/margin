// First ledger lines: rehearsal capital (never revenue) and the start line carrying the HCS-14 UAID and endpoint.
// npx tsx scripts/genesis.ts [https://public-url]
import { need } from '../src/env'
import { openLedger, readTopic } from '../src/ledger'
import { hashscanTx } from '../src/x402'

async function main() {
  const endpoint = process.argv[2] ?? process.env.PUBLIC_URL
  const topic = need('LEDGER_TESTNET_TOPIC_ID')
  const have = new Set((await readTopic(topic, 'testnet')).map((r) => r.e.k))
  const led = await openLedger('testnet')
  try {
    if (!have.has('capital')) {
      const tx = need('MARGIN_FUNDING_TX')
      await led.append({ k: 'capital', source: need('SEED_TESTNET_ACCOUNT_ID'), hbar: 40, tx, note: `rehearsal capital: 40 HBAR account funding, ${hashscanTx(tx, 'testnet')}. Not revenue.` })
    }
    const r = await led.append({ k: 'start', account: need('HEDERA_TESTNET_ACCOUNT_ID'), uaid: need('AGENT_TESTNET_UAID'), endpoint: endpoint ? endpoint + '/api/brief' : undefined, note: have.has('start') ? 'endpoint update' : 'margin online' })
    console.log('genesis written, topic', topic, 'seq', r.seq)
  } finally {
    await led.close()
  }
}
main().catch((e) => {
  console.error(String(e?.message ?? e))
  process.exit(1)
})
