import { rfetch } from '../src/env'
import { NETWORK } from '../src/net'

export type Net = 'mainnet' | 'testnet'

export const mirror = (n: Net) => (n === 'testnet' ? 'https://testnet.mirrornode.hedera.com' : 'https://mainnet.mirrornode.hedera.com')
export const hashscan = (n: Net, kind: 'transaction' | 'account' | 'topic' | 'token', id: string) => `https://hashscan.io/${n}/${kind}/${id}`

export function net(req: Request): Net {
  const q = new URL(req.url).searchParams.get('network')
  return q === 'mainnet' || q === 'testnet' ? q : NETWORK
}

export function topicFor(n: Net): string | null {
  const v = n === 'mainnet' ? process.env.MARGIN_TOPIC_ID || process.env.LEDGER_TOPIC_ID : process.env.MARGIN_TESTNET_TOPIC_ID || process.env.LEDGER_TESTNET_TOPIC_ID
  return v && /^0\.0\.\d+$/.test(v.trim()) ? v.trim() : null
}

export async function getJson<T = any>(url: string): Promise<T> {
  const r = await rfetch(url, { headers: { accept: 'application/json' } }, 4)
  if (!r.ok) throw new Error(`${new URL(url).host}${new URL(url).pathname} -> ${r.status}`)
  return (await r.json()) as T
}

export function json(body: unknown, maxAge = 3, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': `public, s-maxage=${maxAge}, stale-while-revalidate=${maxAge * 4}`,
    },
  })
}

export function fail(e: unknown): Response {
  return json({ error: e instanceof Error ? e.message : String(e) }, 1, 502)
}
