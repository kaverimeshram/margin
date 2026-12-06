import { MIRROR, rfetch } from './env'

// Copied from specialist/src/saucer.ts. Only reached when HEDERA_*KEY_TYPE is unset in .env (mainnet mirror lookup).
export async function accountKeyType(accountId: string): Promise<'ED25519' | 'ECDSA_SECP256K1'> {
  const r = await rfetch(`${MIRROR}/api/v1/accounts/${accountId}`)
  if (!r.ok) throw new Error(`mirror node account lookup ${accountId}: ${r.status}`)
  const j: any = await r.json()
  const t = j.key?._type
  if (t !== 'ED25519' && t !== 'ECDSA_SECP256K1') throw new Error(`unsupported key type ${t} for ${accountId}`)
  return t
}
