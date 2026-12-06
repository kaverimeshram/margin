// Rewrites the "Live books" block of README.md from the deployed API: npx tsx scripts/readme-pnl.ts [base-url]
import { readFileSync, writeFileSync } from 'node:fs'

const base = (process.argv[2] ?? 'https://margin-x402.vercel.app').replace(/\/$/, '')
const usd = (n: number) => '$' + n.toFixed(4)

async function main() {
  const [L, H]: any[] = await Promise.all([fetch(base + '/api/ledger').then((r) => r.json()), fetch(base + '/api/health').then((r) => r.json())])
  const s = L.summary
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
  const block = [
    '<!-- pnl:start -->',
    `Read from [/api/ledger](${base}/api/ledger) and [/api/health](${base}/api/health) at ${stamp}.`,
    '',
    '| Line | Value |',
    '| --- | --- |',
    `| Revenue from other accounts | ${usd(s.revenueUsd)} (${s.salesFromOthers} sales) |`,
    `| Rehearsal sales from our own accounts, not counted | ${usd(s.ourSalesUsd)} (${s.sales - s.salesFromOthers} sales) |`,
    `| Input cost, every line a transaction | ${usd(s.costUsd)} (${s.buys} supplier purchases) |`,
    `| Live quote | ${usd(H.priceUsd)}, ${H.reason} |`,
    `| Trailing input cost per brief | ${usd(H.avgCostUsd)} |`,
    `| USDC balance | ${usd(H.usdcBalanceUsd)} |`,
    '<!-- pnl:end -->',
  ].join('\n')
  const md = readFileSync('README.md', 'utf8')
  if (!md.includes('<!-- pnl:start -->')) throw new Error('README.md has no pnl markers')
  writeFileSync('README.md', md.replace(/<!-- pnl:start -->[\s\S]*?<!-- pnl:end -->/, block))
  console.log(block)
}
main().catch((e) => {
  console.error(String(e?.message ?? e))
  process.exit(1)
})
