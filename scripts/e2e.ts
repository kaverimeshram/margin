// End to end: a separate rehearsal buyer account pays /api/brief, then the run polls the Hedera mirror node and the HCS ledger
// until completion-only post-conditions hold. Exit 1 on any failure.
// npx tsx scripts/e2e.ts [base-url] [--break]
//   --break  corrupts one supplier payTo in the expected values: the run must go red.
import 'dotenv/config'
import { pay, mirrorTxId, hashscanTx } from '../src/x402'
import { readTopic } from '../src/ledger'
import { need, TESTNET_MIRROR } from '../src/env'

const base = (process.argv.find((a) => a.startsWith('http')) ?? 'https://margin-x402.vercel.app').replace(/\/$/, '')
const brk = process.argv.includes('--break')
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
let failures = 0
const check = (ok: boolean, what: string) => {
  console.log((ok ? 'PASS ' : 'FAIL ') + what)
  if (!ok) failures++
}

async function mirrorTx(tx: string): Promise<any> {
  for (let i = 0; i < 25; i++) {
    const r = await fetch(`${TESTNET_MIRROR}/api/v1/transactions/${mirrorTxId(tx)}`)
    if (r.ok) {
      const t = (await r.json() as any).transactions?.find((x: any) => x.result)
      if (t) return t
    }
    await sleep(2500)
  }
  throw new Error('transaction never appeared on the mirror node: ' + tx)
}
const credit = (t: any, to: string): number => {
  const tok = (t.token_transfers ?? []).find((x: any) => x.account === to && x.amount > 0)
  if (tok) return Number(tok.amount)
  return Number((t.transfers ?? []).find((x: any) => x.account === to && x.amount > 0)?.amount ?? 0)
}

async function main() {
  // the buyer signs with BUYER_TESTNET_* by presenting it as the HEDERA_TESTNET_* account for the buyer-side code
  process.env.HEDERA_TESTNET_ACCOUNT_ID = need('BUYER_TESTNET_ACCOUNT_ID')
  process.env.HEDERA_TESTNET_PRIVATE_KEY = need('BUYER_TESTNET_PRIVATE_KEY')
  process.env.HEDERA_TESTNET_KEY_TYPE = 'ECDSA_SECP256K1'
  const margin = need('MARGIN_ACCOUNT_ID_PUBLIC')
  const topic = need('LEDGER_TESTNET_TOPIC_ID')

  const r = await pay(`${base}/api/brief?token=${process.env.E2E_TOKEN ?? '0.0.429274'}`, { network: 'testnet', asset: 'USDC', maxUsd: 0.5 })
  console.log('paid', r.usd, 'USD', r.hashscanUrl)
  const doc: any = r.body
  check(r.status === 200 && typeof doc?.text === 'string' && doc.text.length > 20, 'brief returned with text')

  const t = await mirrorTx(r.paymentTxId)
  check(t.result === 'SUCCESS', 'buyer payment SUCCESS on the mirror node')
  check(credit(t, margin) === Number(r.amountPaid), `exact credit ${r.amountPaid} to Margin ${margin}`)

  const buys: any[] = doc?.costBasis?.buys ?? []
  check(buys.length >= 3, `cost basis lists >= 3 supplier transactions (${buys.length})`)
  for (const [i, bq] of buys.entries()) {
    const st = await mirrorTx(bq.tx)
    const expectTo = brk && i === 0 ? '0.0.1' : bq.payTo
    check(st.result === 'SUCCESS' && credit(st, expectTo) > 0, `supplier ${bq.supplier} paid ${expectTo}: ${bq.hashscan}`)
  }

  let sale: any
  for (let i = 0; i < 30 && !sale; i++) {
    const rows = await readTopic(topic, 'testnet')
    sale = rows.find((x) => x.e.k === 'sale' && mirrorTxId(x.e.tx) === mirrorTxId(r.paymentTxId))
    if (!sale) await sleep(3000)
  }
  check(!!sale, 'sale line on HCS matches the payment tx')
  if (sale?.e.k === 'sale') {
    check(sale.e.ours === true && sale.e.buyer === r.payer, `sale tagged ours (buyer ${sale.e.buyer}), excluded from revenue`)
    console.log('sale line', sale.hashscan)
  }
  const rows = await readTopic(topic, 'testnet')
  const buyLines = rows.filter((x) => x.e.k === 'buy' && x.e.brief === doc.id)
  check(buyLines.length >= 3, `>= 3 buy lines on HCS for brief ${doc.id} (${buyLines.length})`)
  console.log(failures ? `RED: ${failures} failed` : 'GREEN')
  process.exit(failures ? 1 : 0)
}
main().catch((e) => {
  console.error('RED:', String(e?.message ?? e))
  process.exit(1)
})
