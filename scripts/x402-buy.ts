// One paid call to an x402 seller on Hedera mainnet, or testnet with --testnet. Pays USDC by default, HBAR with --hbar.
// npx tsx scripts/x402-buy.ts [--testnet] [--hbar] [--max=0.25] <url>
// Needs HEDERA_ACCOUNT_ID + HEDERA_PRIVATE_KEY (HEDERA_TESTNET_* with --testnet) in .env.
import { pay } from '../src/x402'

const args = process.argv.slice(2)
const network = args.includes('--testnet') ? 'testnet' : 'mainnet'
const maxUsd = Number(args.find((a) => a.startsWith('--max='))?.slice(6) ?? 0.25)
const url = args.find((a) => !a.startsWith('--')) ?? 'https://usevouch.fly.dev/v1/price?pair=HBAR-USDC'

pay(url, { asset: args.includes('--hbar') ? 'HBAR' : 'USDC', maxUsd, maxAmount: args.includes('--hbar') ? 50_000_000_000n : undefined, network })
  .then((r) => {
    console.log(JSON.stringify(r.body))
    console.log(JSON.stringify({ paymentTxId: r.paymentTxId, hashscan: r.hashscanUrl, amountPaid: r.amountPaid, usd: r.usd, asset: r.asset, payTo: r.payTo, confirmed: r.confirmed }))
  })
  .catch((e) => {
    console.error(e.message)
    process.exit(1)
  })
