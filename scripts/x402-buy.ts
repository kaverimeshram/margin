// One paid call (USDC, <= $0.05) to an x402 seller on Hedera mainnet, or testnet with --testnet.
// Needs HEDERA_ACCOUNT_ID + HEDERA_PRIVATE_KEY (HEDERA_TESTNET_* with --testnet) in .env.
import { pay } from '../src/x402'

const args = process.argv.slice(2)
const network = args.includes('--testnet') ? 'testnet' : 'mainnet'
const url = args.find((a) => !a.startsWith('--')) ?? 'https://usevouch.fly.dev/v1/price?pair=HBAR-USDC'

pay(url, { asset: 'USDC', maxUsd: 0.05, network })
  .then((r) => {
    console.log(JSON.stringify(r.body))
    console.log(JSON.stringify({ paymentTxId: r.paymentTxId, hashscan: r.hashscanUrl, amountPaid: r.amountPaid, usd: r.usd, asset: r.asset, payTo: r.payTo, confirmed: r.confirmed }))
  })
  .catch((e) => {
    console.error(e.message)
    process.exit(1)
  })
