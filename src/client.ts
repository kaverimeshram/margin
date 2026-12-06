import { AccountId, Client, Hbar, PrivateKey } from '@hiero-ledger/sdk'
import { need } from './env'
import { mirrorAccount } from './balances'
import type { Network } from './types'

// Copied from specialist/src/hedge.ts (the swap code stays behind).
export async function hederaClient(network: Network = 'mainnet'): Promise<{ client: Client; accountId: string }> {
  const p = network === 'testnet' ? 'HEDERA_TESTNET_' : 'HEDERA_'
  let accountId = process.env[p + 'ACCOUNT_ID'] || ''
  if (!accountId) {
    const a = await mirrorAccount(need(p + 'EVM_ADDRESS'), network)
    if (!a) throw new Error(`${network} account ${process.env[p + 'EVM_ADDRESS']} not funded (absent on mirror)`)
    accountId = a.account
  }
  const client = network === 'testnet' ? Client.forTestnet() : Client.forMainnet()
  client.setOperator(AccountId.fromString(accountId), PrivateKey.fromStringECDSA(need(p + 'PRIVATE_KEY').replace(/^0x/, '')))
  client.setDefaultMaxTransactionFee(new Hbar(5))
  return { client, accountId }
}
