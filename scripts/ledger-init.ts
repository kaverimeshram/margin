// Creates the HCS ledger topic for a network and writes its id to .env (LEDGER_TOPIC_ID or LEDGER_TESTNET_TOPIC_ID).
// npx tsx scripts/ledger-init.ts mainnet|testnet. Keeps an existing topic unless --new is passed.
import { TopicCreateTransaction } from '@hiero-ledger/sdk'
import { mirrorFor, rfetch, setEnv } from '../src/env'
import { hederaClient } from '../src/client'
import { topicEnv } from '../src/ledger'
import type { Network } from '../src/types'

async function main() {
  const network = (process.argv[2] ?? 'mainnet') as Network
  if (network !== 'mainnet' && network !== 'testnet') throw new Error('usage: ledger-init.ts mainnet|testnet [--new]')
  const existing = process.env[topicEnv(network)]
  if (existing && !process.argv.includes('--new')) {
    console.log(`${topicEnv(network)} already set: ${existing} (pass --new to replace it)`)
    return
  }
  const { client, accountId } = await hederaClient(network)
  try {
    const resp = await new TopicCreateTransaction().setTopicMemo(`margin ledger: sales, supplier buys, costs, decisions of ${accountId}`).execute(client)
    const topicId = (await resp.getReceipt(client)).topicId!.toString()
    for (let i = 0; i < 20; i++) {
      const r = await rfetch(`${mirrorFor(network)}/api/v1/topics/${topicId}`)
      if (r.ok) {
        setEnv({ [topicEnv(network)]: topicId })
        console.log(`ledger topic ${topicId} on ${network}, created by ${accountId}: https://hashscan.io/${network}/topic/${topicId}`)
        return
      }
      await new Promise((ok) => setTimeout(ok, 3000))
    }
    throw new Error(`topic ${topicId} never appeared on the ${network} mirror node`)
  } finally {
    client.close()
  }
}
main().catch((e) => {
  console.error(String(e?.message ?? e))
  process.exit(1)
})
