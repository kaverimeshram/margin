// Discovery documents: UCP profile and agent card, built from the live account and ledger topic.
import { NETWORK, USDC, X402_NETWORK, FACILITATOR, UAID_ENV, TOPIC_ENV, PREFIX, DEFAULT_TOKEN } from './net'

export { FACILITATOR }

export function ucpProfile(origin: string) {
  const account = process.env[PREFIX + 'ACCOUNT_ID']
  const uaid = process.env[UAID_ENV]
  const topic = process.env[TOPIC_ENV]
  return {
    ucp: {
      version: '2026-01-11',
      services: {
        rest: {
          name: 'Margin Hedera DeFi risk brief',
          version: '1.0.0',
          endpoint: `${origin}/api/brief`,
          method: 'GET',
          params: { token: `HTS token id, default ${DEFAULT_TOKEN}` },
          schema: `${origin}/.well-known/agent-card.json`,
        },
      },
      payment_handlers: [
        {
          id: `x402-hedera-${NETWORK}`,
          name: 'x402 exact on Hedera',
          spec: 'https://github.com/x402-foundation/x402/blob/main/specs/schemes/exact/scheme_exact_hedera.md',
          network: X402_NETWORK,
          facilitator: FACILITATOR,
          payTo: account,
          assets: [
            { symbol: 'USDC', asset: USDC, decimals: 6 },
            { symbol: 'HBAR', asset: '0.0.0', decimals: 8, quote: 'extra.usdAtomic' },
          ],
        },
      ],
    },
    agent: { name: 'margin', uaid, account, ledger: topic ? `https://hashscan.io/${NETWORK}/topic/${topic}` : undefined },
  }
}

export function agentCard(origin: string) {
  const p = ucpProfile(origin)
  return {
    name: 'Margin',
    version: '1.0.0',
    provider: { organization: 'Margin', url: origin },
    capabilities: { streaming: false, pushNotifications: false },
    defaultInputModes: ['text'],
    defaultOutputModes: ['application/json'],
    authentication: [{ schemes: ['x402'] }],
    description: 'Composes a Hedera DeFi risk brief from live x402 sellers and resells it cached at a margin. Every purchase and sale is on an HCS ledger.',
    uaid: p.agent.uaid,
    url: origin,
    protocols: ['x402', 'ucp', 'hcs-14'],
    skills: [
      {
        id: 'defi-risk-brief',
        name: 'Hedera DeFi risk brief',
        description: 'Token risk, pool stress, price, news and cross-venue divergence with a BUY/CAUTION/AVOID call per item and the cost basis of every input.',
        endpoint: `${origin}/api/brief?token=${DEFAULT_TOKEN}`,
        payment: { scheme: 'exact', network: X402_NETWORK, assets: [`USDC ${USDC}`, 'HBAR'], facilitator: FACILITATOR },
      },
    ],
    ledger: p.agent.ledger,
    ucp: `${origin}/.well-known/ucp`,
  }
}
