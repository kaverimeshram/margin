// Rewrites the "Live books" block of README.md from the deployed API: npx tsx scripts/readme-pnl.ts [base-url]
import { readFileSync, writeFileSync } from 'node:fs'

const base = (process.argv[2] ?? 'https://margin-x402.vercel.app').replace(/\/$/, '')
const usd = (n: number) => '$' + n.toFixed(4)

async function main() {
  const [L, H]: any[] = await Promise.all([fetch(base + '/api/ledger').then((r) => r.json()), fetch(base + '/api/health').then((r) => r.json())])
  const s = L.summary
  const read = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
  const last = L.rows[L.rows.length - 1]
  const stamp = last ? last.ts.slice(0, 16).replace('T', ' ') + ' UTC' : read
  const base10 = Math.max(0.1, 3 * H.avgCostUsd)
  const maths = H.reason.includes('0.7x') ? `max($0.10, 3 x ${usd(H.avgCostUsd)}) = ${usd(base10)}, x 0.7 after six quiet hours = ${usd(base10 * 0.7)}` : H.reason
  const cover = Math.ceil(s.costUsd / H.priceUsd)
  const block = [
    '<!-- pnl:start -->',
    `Read from [/api/ledger](${base}/api/ledger) and [/api/health](${base}/api/health) at ${read}. The ledger's last line is ${stamp} (${L.rows.length} lines).`,
    '',
    '| Line | Value |',
    '| --- | --- |',
    `| Revenue from other accounts | ${usd(s.revenueUsd)} (${s.salesFromOthers} sales) |`,
    `| Agent-run purchases, listed by buyer id, kept apart from revenue | ${usd(s.ourSalesUsd)} (${s.sales - s.salesFromOthers} purchases) |`,
    `| Input cost, every line a transaction | ${usd(s.costUsd)} (${s.buys} supplier purchases) |`,
    `| Live quote | ${usd(H.priceUsd)}: ${maths} |`,
    `| Sales from other accounts at the live quote that cover all input cost to date | ${cover} (each sale after the first in a 10 minute cache window adds its full price as margin) |`,
    `| Trailing input cost per brief | ${usd(H.avgCostUsd)} |`,
    `| Guard thresholds at this cost | conserve below ${usd(2 * H.avgCostUsd)}, pause below ${usd(H.avgCostUsd)} of USDC |`,
    `| USDC balance | ${usd(H.usdcBalanceUsd)} |`,
    '<!-- pnl:end -->',
  ].join('\n')
  const line = `<!-- pnl-line:start -->\n**Ledger last line ${stamp}, read ${read}** (live from [/api/ledger](${base}/api/ledger)): revenue from other accounts ${usd(s.revenueUsd)}, input cost ${usd(s.costUsd)} across ${s.buys} supplier purchases, ${s.sales - s.salesFromOthers} agent-run purchases kept apart from revenue, live quote ${usd(H.priceUsd)}, and ${cover} sales from other accounts at that quote in one cache window cover all input cost to date.\n<!-- pnl-line:end -->`
  let md = readFileSync('README.md', 'utf8')
  md = md.replace(/<!-- pnl-line:start -->[\s\S]*?<!-- pnl-line:end -->/, line)
  if (!md.includes('<!-- pnl:start -->')) throw new Error('README.md has no pnl markers')
  writeFileSync('README.md', md.replace(/<!-- pnl:start -->[\s\S]*?<!-- pnl:end -->/, block))
  console.log(block)
}
main().catch((e) => {
  console.error(String(e?.message ?? e))
  process.exit(1)
})
