// Associates the HEDERA_TESTNET_ACCOUNT_ID account with testnet USDC (0.0.429274) so it can pay in USDC.
import { AccountId, Client, PrivateKey, TokenAssociateTransaction } from '@hiero-ledger/sdk'
import { need } from '../src/env'
import { tokenBalance } from '../src/balances'
import { USDC_TESTNET } from '../src/x402'

async function main() {
  const id = need('HEDERA_TESTNET_ACCOUNT_ID')
  const c = Client.forTestnet()
  c.setOperator(AccountId.fromString(id), PrivateKey.fromStringECDSA(need('HEDERA_TESTNET_PRIVATE_KEY').replace(/^0x/, '')))
  try {
    const r = await (await new TokenAssociateTransaction().setAccountId(id).setTokenIds([USDC_TESTNET]).execute(c)).getReceipt(c)
    console.log(id, 'associate', r.status.toString())
  } catch (e: any) {
    console.log(id, String(e.message ?? e).slice(0, 100))
  } finally {
    c.close()
  }
  console.log(id, 'USDC', Number(await tokenBalance(id, USDC_TESTNET, 'testnet')) / 1e6)
}
main()
