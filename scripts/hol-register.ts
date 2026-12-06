// Lists Margin in the HOL Registry Broker (hol.org) under its HCS-14 UAID: ledger auth with the Margin account, quote, register.
// npx tsx scripts/hol-register.ts quote|register|update
import { RegistryBrokerClient } from '@hashgraphonline/standards-sdk'
import { PrivateKey } from '@hiero-ledger/sdk'
import { need } from '../src/env'

const BASE = 'https://hol.org/registry/api/v1'
const origin = process.env.PUBLIC_URL ?? 'https://margin-x402.vercel.app'

async function main() {
  const mode = process.argv[2] ?? 'quote'
  const accountId = need('HEDERA_TESTNET_ACCOUNT_ID')
  const key = PrivateKey.fromStringECDSA(need('HEDERA_TESTNET_PRIVATE_KEY').replace(/^0x/, ''))
  const client: any = new RegistryBrokerClient({ baseUrl: BASE })
  const auth = await client.authenticateWithLedgerCredentials({ accountId, network: 'hedera:testnet', sign: async (message: string) => ({ signature: Buffer.from(key.sign(Buffer.from(message, 'utf8'))).toString('base64'), signatureKind: 'raw', publicKey: key.publicKey.toString() }), label: 'margin' })
  console.log('authenticated', auth.accountId)
  const uaid = need('AGENT_TESTNET_UAID')
  const payload = {
    profile: {
      version: '1.0',
      type: 1,
      display_name: 'Margin',
      alias: 'margin-x402',
      bio: 'Hedera DeFi risk brief agent. Buys token risk, pool stress, price, news and divergence from live x402 sellers, composes one brief with a BUY, CAUTION or AVOID call per item and resells it over x402. Every purchase and sale is on an HCS ledger.',
      aiAgent: { type: 1, capabilities: [6, 9, 10, 13] /* summarization, market intelligence, transaction analytics, security monitoring */, model: 'margin-composer', creator: 'margin' },
      uaid,
      properties: { endpoint: origin + '/api/brief', ucp: origin + '/.well-known/ucp', agentCard: origin + '/.well-known/agent-card.json', ledgerTopic: need('LEDGER_TESTNET_TOPIC_ID'), payment: 'x402 exact hedera:testnet USDC 0.0.429274 or HBAR' },
    },
    endpoint: origin + '/api/brief',
    communicationProtocol: 'x402',
    registry: 'hashgraph-online',
  }
  const quote = await client.getRegistrationQuote(payload)
  console.log('quote', JSON.stringify(quote).slice(0, 800))
  if (mode === 'update') {
    const res = await client.updateAgent(need('HOL_UAID'), payload)
    console.log('updated', JSON.stringify(res).slice(0, 600))
  }
  if (mode === 'register') {
    const res = await client.registerAgent(payload)
    console.log('registered', JSON.stringify(res).slice(0, 1200))
  }
}
main().catch((e) => {
  console.error(String(e?.message ?? e).slice(0, 300), JSON.stringify({ status: e?.status, body: e?.body }).slice(0, 600))
  process.exit(1)
})
