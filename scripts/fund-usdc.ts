// Moves rehearsal USDC from the buyer account to Margin and books it as capital (never revenue).
// npx tsx scripts/fund-usdc.ts <usdc>
import { AccountId, Client, PrivateKey, TransferTransaction } from '@hiero-ledger/sdk'
import { need } from '../src/env'
import { openLedger } from '../src/ledger'
import { USDC_TESTNET, hashscanTx } from '../src/x402'

async function main() {
  const usdc = Number(process.argv[2])
  if (!(usdc > 0)) throw new Error('usage: fund-usdc.ts <usdc>')
  const from = need('BUYER_TESTNET_ACCOUNT_ID')
  const to = need('HEDERA_TESTNET_ACCOUNT_ID')
  const c = Client.forTestnet()
  c.setOperator(AccountId.fromString(from), PrivateKey.fromStringECDSA(need('BUYER_TESTNET_PRIVATE_KEY').replace(/^0x/, '')))
  let tx: string
  try {
    const raw = BigInt(Math.round(usdc * 1e6))
    const resp = await new TransferTransaction().addTokenTransfer(USDC_TESTNET, from, -raw).addTokenTransfer(USDC_TESTNET, to, raw).execute(c)
    await resp.getReceipt(c)
    tx = resp.transactionId.toString()
  } finally {
    c.close()
  }
  const led = await openLedger('testnet')
  try {
    await led.append({ k: 'capital', source: from, usdc, tx, note: `rehearsal USDC from the buyer account, ${hashscanTx(tx, 'testnet')}. Not revenue.` })
  } finally {
    await led.close()
  }
  console.log('funded', usdc, 'USDC', hashscanTx(tx, 'testnet'))
}
main().catch((e) => {
  console.error(String(e?.message ?? e))
  process.exit(1)
})
