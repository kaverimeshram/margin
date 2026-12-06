// Creates a fresh ECDSA testnet account funded by the seed account (rehearsal capital), writes its keys to .env.
// npx tsx scripts/create-account.ts margin|buyer [hbar]
import { AccountCreateTransaction, AccountId, Client, Hbar, PrivateKey } from '@hiero-ledger/sdk'
import { need, rfetch, setEnv, TESTNET_MIRROR } from '../src/env'
import { hashscanTx } from '../src/x402'

async function main() {
  const role = process.argv[2]
  if (role !== 'margin' && role !== 'buyer') throw new Error('usage: create-account.ts margin|buyer [hbar]')
  const hbar = Number(process.argv[3] ?? (role === 'margin' ? 40 : 15))
  const p = role === 'margin' ? 'HEDERA_TESTNET_' : 'BUYER_TESTNET_'
  if (process.env[p + 'ACCOUNT_ID']) return console.log(role, 'account exists:', process.env[p + 'ACCOUNT_ID'])
  const seed = need('SEED_TESTNET_ACCOUNT_ID')
  const client = Client.forTestnet()
  client.setOperator(AccountId.fromString(seed), PrivateKey.fromStringECDSA(need('SEED_TESTNET_PRIVATE_KEY').replace(/^0x/, '')))
  try {
    const key = PrivateKey.generateECDSA()
    const resp = await new AccountCreateTransaction().setKeyWithoutAlias(key.publicKey).setInitialBalance(new Hbar(hbar)).setMaxAutomaticTokenAssociations(-1).execute(client)
    const id = (await resp.getReceipt(client)).accountId!.toString()
    const tx = resp.transactionId.toString()
    setEnv({ [p + 'ACCOUNT_ID']: id, [p + 'PRIVATE_KEY']: key.toStringRaw(), [p + 'KEY_TYPE']: 'ECDSA_SECP256K1', [p + 'EVM_ADDRESS']: '0x' + key.publicKey.toEvmAddress(), [role === 'margin' ? 'MARGIN_FUNDING_TX' : 'BUYER_FUNDING_TX']: tx })
    for (let i = 0; i < 20; i++) {
      if ((await rfetch(TESTNET_MIRROR + '/api/v1/accounts/' + id)).ok) break
      await new Promise((r) => setTimeout(r, 3000))
    }
    console.log(role, id, hbar + ' HBAR from ' + seed, hashscanTx(tx, 'testnet'))
  } finally {
    client.close()
  }
}
main().catch((e) => {
  console.error(String(e?.message ?? e))
  process.exit(1)
})
