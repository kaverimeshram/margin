import { mirrorFor, rfetch } from './env'
import type { Network } from './types'

/** Mirror node account record by 0.0.x or EVM address (alias or long-zero); null when the account does not exist. */
export async function mirrorAccount(idOrEvm: string, network: Network = 'mainnet'): Promise<any | null> {
  const r = await rfetch(`${mirrorFor(network)}/api/v1/accounts/${idOrEvm}`)
  if (r.status === 404) return null
  if (!r.ok) throw new Error(`mirror ${network} account ${idOrEvm}: ${r.status}`)
  return r.json()
}

/** Raw balance of one HTS token held by an account (0n when not associated or empty). */
export async function tokenBalance(accountId: string, tokenId: string, network: Network = 'mainnet'): Promise<bigint> {
  const r = await rfetch(`${mirrorFor(network)}/api/v1/accounts/${accountId}/tokens?token.id=${tokenId}`)
  if (!r.ok) throw new Error(`mirror ${network} token balance ${accountId}/${tokenId}: ${r.status}`)
  const j: any = await r.json()
  return BigInt(j.tokens?.[0]?.balance ?? 0)
}

export interface Holdings {
  hbar: number
  tokens: Record<string, bigint> // token id -> raw balance
  associated: Set<string>
  evm: string
}

export async function holdings(accountId: string, network: Network = 'mainnet'): Promise<Holdings> {
  const MIRROR = mirrorFor(network)
  const r = await rfetch(`${MIRROR}/api/v1/accounts/${accountId}?limit=100`)
  if (!r.ok) throw new Error(`balance read ${r.status}`)
  const j: any = await r.json()
  const tokens: Record<string, bigint> = {}
  for (const t of j.balance.tokens ?? []) tokens[t.token_id] = BigInt(t.balance)
  const rel = await rfetch(`${MIRROR}/api/v1/accounts/${accountId}/tokens?limit=100`)
  const associated = new Set<string>(((await rel.json()) as any).tokens?.map((t: any) => t.token_id) ?? [])
  return { hbar: Number(j.balance.balance) / 1e8, tokens, associated, evm: j.evm_address }
}

