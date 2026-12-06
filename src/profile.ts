// Discovery documents: UCP profile and agent card, built from the live account and ledger topic.
import { USDC_TESTNET } from './x402'

export const FACILITATOR = 'https://api.testnet.blocky402.com'

export function ucpProfile(origin: string) {
  const account = process.env.HEDERA_TESTNET_ACCOUNT_ID
  const uaid = process.env.AGENT_TESTNET_UAID
  const topic = process.env.LEDGER_TESTNET_TOPIC_ID
  return {
    ucp: {
      version: '2026-01-11',
      services: {
        rest: {
          name: 'Margin Hedera DeFi risk brief',
          version: '1.0.0',
          endpoint: `${origin}/api/brief`,
          method: 'GET',
          params: { token: 'HTS token id, default 0.0.429274' },
          schema: `${origin}/.well-known/agent-card.json`,
        },
      },
      payment_handlers: [
        {
          id: 'x402-hedera-testnet',
          name: 'x402 exact on Hedera',
          spec: 'https://github.com/x402-foundation/x402/blob/main/specs/schemes/exact/scheme_exact_hedera.md',
          network: 'hedera:testnet',
          facilitator: FACILITATOR,
          payTo: account,
          assets: [
            { symbol: 'USDC', asset: USDC_TESTNET, decimals: 6 },
            { symbol: 'HBAR', asset: '0.0.0', decimals: 8, quote: 'extra.usdAtomic' },
          ],
        },
      ],
    },
    agent: { name: 'margin', uaid, account, ledger: topic ? `https://hashscan.io/testnet/topic/${topic}` : undefined },
  }
}

export function agentCard(origin: string) {
  const p = ucpProfile(origin)
  return {
    name: 'Margin',
    description: 'Composes a Hedera DeFi risk brief from live x402 sellers and resells it cached at a margin. Every purchase and sale is on an HCS ledger.',
    uaid: p.agent.uaid,
    url: origin,
    protocols: ['x402', 'ucp', 'hcs-14'],
    skills: [
      {
        id: 'defi-risk-brief',
        name: 'Hedera DeFi risk brief',
        description: 'Token risk, pool stress, price, news and cross-venue divergence with a BUY/CAUTION/AVOID call per item and the cost basis of every input.',
        endpoint: `${origin}/api/brief?token=0.0.429274`,
        payment: { scheme: 'exact', network: 'hedera:testnet', assets: ['USDC 0.0.429274', 'HBAR'], facilitator: FACILITATOR },
      },
    ],
    ledger: p.agent.ledger,
    ucp: `${origin}/.well-known/ucp`,
  }
}
