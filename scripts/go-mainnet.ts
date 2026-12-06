// One command from a funded mainnet alias to a live mainnet run: HEDERA_NETWORK=mainnet npx tsx scripts/go-mainnet.ts
// Idempotent. Exits 2 while the account is not on the mainnet mirror node yet.
// Steps: resolve the account id, associate USDC, create the HCS topic, mint the HCS-14 UAID, write capital and start lines,
// compose one live brief (usevouch + rhizo suppliers) and append the mainnet HashScan links to the README.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { AccountId, Client, PrivateKey, TokenAssociateTransaction } from '@hiero-ledger/sdk'
import { need, rfetch, setEnv } from '../src/env'
import { mirrorAccount, tokenBalance } from '../src/balances'
import { hashscanTx } from '../src/x402'
import { openLedger, readTopic } from '../src/ledger'

process.env.HEDERA_NETWORK = 'mainnet'
const USDC = '0.0.456858'
const MIRROR = 'https://mainnet.mirrornode.hedera.com'
const sh = (cmd: string, args: string[]) => execFileSync(cmd, args, { stdio: 'inherit', env: { ...process.env, HEDERA_NETWORK: 'mainnet' } })

async function main() {
  const acct = await mirrorAccount(need('HEDERA_EVM_ADDRESS'), 'mainnet')
  if (!acct) {
    console.log('mainnet alias not on the mirror node yet')
    process.exit(2)
  }
  const id: string = acct.account
  setEnv({ HEDERA_ACCOUNT_ID: id })
  console.log('mainnet account', id, 'HBAR', Number(acct.balance.balance) / 1e8)

  const c = Client.forMainnet()
  c.setOperator(AccountId.fromString(id), PrivateKey.fromStringECDSA(need('HEDERA_PRIVATE_KEY').replace(/^0x/, '')))
  try {
    const rel: any = await (await rfetch(`${MIRROR}/api/v1/accounts/${id}/tokens?token.id=${USDC}`)).json()
    if (!rel.tokens?.length) {
      const r = await (await new TokenAssociateTransaction().setAccountId(id).setTokenIds([USDC]).execute(c)).getReceipt(c)
      console.log('associate USDC', r.status.toString())
    }
  } finally {
    c.close()
  }
  console.log('USDC', Number(await tokenBalance(id, USDC, 'mainnet')) / 1e6)

  if (!process.env.LEDGER_TOPIC_ID) sh('npx', ['tsx', 'scripts/ledger-init.ts', 'mainnet'])
  if (!process.env.AGENT_UAID) sh('npx', ['tsx', 'scripts/identity.ts', 'mainnet'])
  // dotenv loaded at start: re-read what the children wrote
  const env = Object.fromEntries(readFileSync('.env', 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]))
  Object.assign(process.env, env)
  const topic = need('LEDGER_TOPIC_ID')

  const have = new Set((await readTopic(topic, 'mainnet')).map((r) => r.e.k))
  const led = await openLedger('mainnet')
  try {
    if (!have.has('capital')) {
      const txs: any = await (await rfetch(`${MIRROR}/api/v1/transactions?account.id=${id}&order=asc&limit=25`)).json()
      for (const t of txs.transactions ?? []) {
        const hbar = (t.transfers ?? []).find((x: any) => x.account === id && x.amount > 0)
        const usdc = (t.token_transfers ?? []).find((x: any) => x.account === id && x.token_id === USDC && x.amount > 0)
        if (!hbar && !usdc) continue
        const from = (t.transfers ?? []).find((x: any) => x.amount < 0 && x.account !== id)?.account ?? (t.token_transfers ?? []).find((x: any) => x.amount < 0)?.account ?? 'owner'
        const txid = t.transaction_id.replace(/^(0\.0\.\d+)-(\d+)-(\d+)$/, '$1@$2.$3')
        await led.append({ k: 'capital', source: from, hbar: usdc ? undefined : Number(hbar.amount) / 1e8, usdc: usdc ? Number(usdc.amount) / 1e6 : undefined, tx: txid, note: `owner funding on mainnet, ${hashscanTx(txid, 'mainnet')}. Not revenue.` })
      }
    }
    if (!have.has('start')) await led.append({ k: 'start', account: id, uaid: need('AGENT_UAID'), endpoint: 'https://margin-x402.vercel.app/api/brief', note: 'margin online on mainnet' })
  } finally {
    await led.close()
  }

  const { getBrief } = await import('../src/brief')
  const doc = await getBrief(USDC)
  console.log(JSON.stringify({ id: doc.id, text: doc.text, cost: doc.costBasis, omitted: doc.omitted }, null, 2))

  const md = readFileSync('README.md', 'utf8')
  if (!md.includes('<!-- mainnet -->')) {
    const rows = doc.costBasis.buys.map((b) => `| ${b.supplier} | $${b.usd} | [tx](${b.hashscan}) |`).join('\n')
    writeFileSync('README.md', md.trimEnd() + `

## Mainnet

<!-- mainnet -->
Margin runs the same code on Hedera mainnet with HEDERA_NETWORK=mainnet, paying usevouch and rhizo in USDC through the Blocky402 mainnet facilitator.

- Account: [${id}](https://hashscan.io/mainnet/account/${id})
- Ledger topic: [${topic}](https://hashscan.io/mainnet/topic/${topic})

| Supplier | Paid | HashScan |
| --- | --- | --- |
${rows}
`)
  }
  console.log('mainnet run complete')
}
main().catch((e) => {
  console.error(String(e?.message ?? e))
  process.exit(1)
})
