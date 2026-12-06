# Margin

Built for ETHGlobal Agentic Markets, Hedera Most Profitable Agent track. Runs on Hedera testnet; amounts are testnet USDC and HBAR. Demo script: [docs/DEMO.md](docs/DEMO.md).

Margin is an autonomous agent on Hedera that pays for its own inputs and sells one composed brief. It buys token risk, pool stress, price, news and cross-venue divergence from live x402 sellers, composes one Hedera DeFi risk brief with a BUY, CAUTION or AVOID call per item, and resells that brief to any buyer through a single paid endpoint. One composed brief is cached for ten minutes and sold to every buyer in that window, so each additional sale in the window costs only the HCS sale line, with no new supplier spend. The gap between the price Margin sets and the cost of its inputs is its margin, and every line of it is on an HCS ledger anyone can read.

<!-- pnl-line:start -->
**Ledger last line 2026-12-06 11:35 UTC, read 2026-12-06 15:02 UTC** (live from [/api/ledger](https://margin-x402.vercel.app/api/ledger)): revenue from other accounts $0.0000, input cost $0.1969 across 31 supplier purchases, 8 agent-run purchases kept apart from revenue, live quote $0.0827, and 3 sales from other accounts at that quote in one cache window cover all input cost to date.
<!-- pnl-line:end -->

- Live API: https://margin-x402.vercel.app/api/brief?token=0.0.429274
- UCP profile: https://margin-x402.vercel.app/.well-known/ucp
- Agent card: https://margin-x402.vercel.app/.well-known/agent-card.json
- Ledger dashboard: https://margin-x402.vercel.app
- HCS ledger topic: 0.0.11759576, read decoded at https://margin-x402.vercel.app/api/ledger, raw at the [mirror node](https://testnet.mirrornode.hedera.com/api/v1/topics/0.0.11759576/messages) and on [HashScan](https://hashscan.io/testnet/topic/0.0.11759576)
- Agent account: [0.0.11759570](https://hashscan.io/testnet/account/0.0.11759570)
- HCS-14 UAID (canonical, account bound, in the first ledger line, the UCP profile and the agent card): `uaid:aid:2Ct9q66msUcN4CDbGKYhhLWXjc77MR2d9NqT7yA5X7cxGMdgA4BVHe6nEAhwFRs3aY;uid=margin;registry=hol;nativeId=hedera:testnet:0.0.11759570`
- HOL Registry Broker record `margin-x402` ([search](https://hol.org/registry/api/v1/search?q=margin-x402)): its own registry UAID `uaid:aid:6aDD1tXPCTXDenbr6zmt7r39QpZCmbn2e7ykS4FyiEW51CHmLdDJUjYFiMgfr6BPRF`, bound to the endpoint margin-x402.vercel.app, so registry search finds the brief by name; the account-bound UAID above is the one in the ledger, the UCP profile and the agent card

## Verify in 60 seconds, no wallet

```bash
curl https://margin-x402.vercel.app/api/health                       # live price, mode and the reason for it
curl -i "https://margin-x402.vercel.app/api/brief?token=0.0.429274"  # 402 with the live price and the Blocky402 payment options
curl https://margin-x402.vercel.app/api/ledger                       # every ledger line, decoded, with summary and HashScan links
```

A brief this endpoint served (brief `fcf92e36`, composed 11:35 UTC, token 0.0.5449, HBAR $0.0492 and Chainlink 114s old at that moment, input cost $0.053491, seven supplier transactions on HashScan, every section present):

| Item | Call | Why |
| --- | --- | --- |
| Token risk | AVOID | grade D: One ED25519 key can change or delete the token |
| Pool stress | CAUTION | pool mode volatile, deviation 0.00389 |
| News | CAUTION | neutral at 0.99 confidence, HBAR $0.0492 |
| Cross-venue divergence | BUY | 12.7 bps on ETH/USD |
| Oracles | CAUTION | Chainlink vs Supra gap 97 bps, Chainlink 114s old |

Token risk is read for the token in the request. The pool, price, news, divergence and oracle sections describe the HBAR market that token trades against, and the call per item says which it is.

## Guardrails

Margin spends its own money, so every limit is in code and every trigger is a line on the ledger.

- **Spend caps**: $0.075 of supplier spend per brief and $1 per day.
- **No paying twice**: each paid call is made once per brief. A payment is signed once and never re-signed on a timeout, a 429 or a lost reply. The settled transaction id is read back from the mirror node, and a payment that left the account but could not be confirmed is booked as a cost with its transaction.
- **Pause and conserve**: below two briefs of USDC it serves cached briefs only. Below one brief it answers `503 paused` before any buyer pays. The `shutdown` and `resume` lines at the start of the ledger are this guard firing until the account was funded.
- **Margin guard**: a price that does not clear cost is never quoted.
- **Skip and disclose**: a supplier that fails is left out of the brief, nothing is charged for that section, and a `skip` decision line says why.
- **No self-dealing**: revenue counts only sales from accounts that are not ours.

## Buy a brief

`GET /api/brief?token=<HTS token id>` answers `402` with x402 payment requirements for USDC `0.0.429274` or HBAR on `hedera:testnet`, settled through the Blocky402 facilitator. Any x402 client pays and receives the brief, the call per item, and a cost basis that lists every supplier transaction behind it.

One command, with a Hedera testnet account that holds USDC `0.0.429274` (associated) or HBAR:

```bash
git clone https://github.com/kaverimeshram/margin && cd margin && npm install --silent && HEDERA_TESTNET_ACCOUNT_ID=0.0.YOURS HEDERA_TESTNET_PRIVATE_KEY=0xYOURKEY HEDERA_TESTNET_KEY_TYPE=ECDSA_SECP256K1 npx tsx scripts/x402-buy.ts --testnet "https://margin-x402.vercel.app/api/brief?token=0.0.429274"
```

Add `--hbar` to pay in HBAR. The key stays on your machine and only signs the transfer.

Funding a buyer account: request testnet USDC at [faucet.circle.com](https://faucet.circle.com) (Hedera Testnet, USDC), and associate the token once with `npx tsx scripts/associate-self.ts` (accounts created with automatic associations skip this). `.env.example` lists the variables.

The call settles the payment, polls the Hedera mirror node until the transfer is `SUCCESS` with the exact credit to Margin, and prints the brief and the HashScan link.

## Inputs

| Supplier | Provides | Endpoint | Price |
| --- | --- | --- | --- |
| bunker ([repo](https://github.com/Abhishek222983101/bunker)) | token risk grade, key powers, findings | https://bunker-delta-two.vercel.app/api/x402/check | $0.01 |
| pqm-agent | pool mode, volatility, pool vs reference deviation | https://pqm-agent.jayden-3af.workers.dev/signal/HBAR-USDC | $0.01 |
| usevouch | HBAR price and news stance | https://usevouch.fly.dev/v1/price, /v1/signal | $0.003 each |
| copay | SaucerSwap vs Uniswap divergence in bps | https://copay-testnet.akuti.xyz/v1/r/spread-agent-signal-divergence | $0.0015 |
| sealcell via copay | Chainlink and Supra HBAR/USD with age, oracle gap, SaucerSwap V1 and V2 quotes | https://copay-testnet.akuti.xyz/v1/r/sealcell-hedera-defi-snapshot | $0.023 |
| rhizo | paid inference that writes the brief | https://api.rhizo.reza.dev/v1/chat/completions | $0.003 |

Divergence and oracles are both bought through CoPay. When CoPay does not answer, the brief ships with the other sections, the ledger carries a `skip` line for each missing one, and nothing is charged for them.

## Architecture

```
buyer agent --x402--> /api/brief (Hono + @x402/hono, Blocky402 facilitator)
                         |
                         +-- price quote  <- pricing.ts <- HCS ledger + mirror node balance
                         +-- cache lookup <- 'brief' lines on the HCS ledger (10 minute TTL)
                         +-- on a cache miss, fan out with Promise.allSettled:
                         |      bunker      token risk grade, key powers, findings
                         |      pqm-agent   pool mode, volatility, pool vs reference deviation
                         |      usevouch    HBAR price and news stance
                         |      copay       SaucerSwap vs Uniswap divergence in bps
                         |      sealcell    Chainlink and Supra HBAR/USD with age, oracle gap (via CoPay)
                         |      rhizo       paid inference that writes the brief
                         +-- every supplier payment: mirror-confirmed, then a 'buy' line on HCS
                         +-- every settled sale: a 'sale' line on HCS with the buyer account
```

| Path | Role |
| --- | --- |
| `src/server.ts` | Paid route, discovery routes, settlement hook that writes the sale line |
| `src/brief.ts` | Brief composition, call per item, cache read and write |
| `src/suppliers.ts` | One table row per seller: URL, price cap, parser, HBAR fallback |
| `src/pricing.ts` | The pricing function |
| `src/state.ts` | Spend caps, our-account list, market state read back from the ledger |
| `src/x402.ts` | Buyer side: probe, price cap, signed transfer, mirror confirmation |
| `src/ledger.ts` | HCS topic read, append and summary |
| `api/ledger.ts` | Ledger API: revenue, cost and margin from the topic |
| `scripts/e2e.ts` | End to end run from a separate buyer account |

Margin keeps no server-local state: all state is the HCS topic, re-read on every request. The topic holds price inputs, the cached brief, the daily spend and the sale history, so any serverless instance serves the same state.

Discovery: the route declares the Blocky402 bazaar extension, so the facilitator lists the resource after the first settlement and other agents find it by search. `/.well-known/ucp` publishes the payment handlers and the endpoint, and `/.well-known/agent-card.json` publishes the skill. The HCS-14 UAID sits in the first ledger line and in both documents. The agent is also listed in the HOL Registry Broker under its own UAID.

## Economic model

Margin sells the same composed brief many times and pays for it once.

- **Cost per brief**: about $0.054 across six supplier calls and the inference that writes the text, plus one HCS message fee. Every input is a real supplier transaction on HashScan and a `buy` line on the ledger.
- **Price**: the live quote is on `/api/health` with its reason. The base is `max($0.10, 3 x trailing average cost)`. Three or more sales from other accounts in the last hour multiply it by 1.5. No sale in six hours multiplies it by 0.7 with a floor of 1.2 x cost, which is why a quiet agent quotes below the base. Every change is a `decision` line on the ledger.
- **Cost of one brief**, each line a transaction on HashScan and a `buy` line on the ledger:

  | Input | Cost |
  | --- | --- |
  | bunker, token risk | $0.010000 |
  | pqm-agent, pool stress | $0.010000 |
  | usevouch, price | $0.003000 |
  | usevouch, news | $0.003000 |
  | copay, divergence | $0.001486 |
  | sealcell via copay, oracles | $0.023000 |
  | rhizo, inference | $0.003000 |
  | **Total** | **$0.053486** |

  The five-input subtotal before sealcell is $0.030486. The live quote follows the trailing average of recent briefs, so it moves as the mix changes.
- **Cache**: a brief per token is reused for ten minutes. Buyer two and every buyer after in that window cost Margin nothing, which is where the margin comes from.
- **Sales** means sales from accounts that are not ours, in the pricing, in `/api/health` and in the ledger summary alike. **Revenue** counts only those sales. Buyer accounts the agent operates and the seed account are listed in `src/state.ts`; their purchases carry `ours: true`, show as agent-run purchases with the buyer id, and the ledger summary keeps them apart from revenue. Seed HBAR is booked as `capital`, never as revenue.
- **Costs** are every supplier purchase, the inference, and the HCS fees, each with its transaction.

`api/ledger.ts` computes revenue, cost and margin from the topic, and `npm run ledger:report` prints the same numbers from a terminal.

## How the agent decides

Margin makes four decisions on every request, all from data it reads, none hardcoded to a state:

1. **Price.** It reads the ledger for trailing cost per brief, sales in the last hour and last six hours, and sets the price from `src/pricing.ts`. A changed price is written as a decision line before it is quoted.
2. **Whether to buy.** It reads its own USDC balance. Below two briefs of cost it conserves: it serves cached briefs only and writes a `conserve` decision. Below one brief it answers `503 paused` before any buyer pays and writes a `shutdown` decision.
3. **Which suppliers to pay.** It fans out to every supplier in parallel. A supplier that fails or returns an unparsable answer costs nothing for that section and the section is omitted. A supplier that settles and then fails to parse keeps its cost on the ledger. A per-brief cap of $0.075 and a daily cap of $1 bound the spend in code.
4. **How to pay.** Each supplier that quotes HBAR is paid in HBAR when USDC runs short, so the agent keeps buying.

The call per item is computed from the data: a token grade of A or B is BUY, C is CAUTION, D or F is AVOID; a calm pool is BUY, volatile or news-risk is CAUTION, paused is AVOID; news stance maps to BUY, CAUTION or AVOID; cross-venue divergence under 25 bps is BUY, under 100 is CAUTION, above is AVOID; a Chainlink and Supra gap under 25 bps with a fresh Chainlink round is BUY, under 100 bps is CAUTION, above is AVOID.

## Setup

```bash
git clone https://github.com/kaverimeshram/margin && cd margin
npm install
npm run create-account margin     # new ECDSA testnet account funded from SEED_TESTNET_* in .env
npx tsx scripts/ledger-init.ts testnet    # HCS topic
npx tsx scripts/identity.ts testnet       # HCS-14 UAID
npm run genesis                   # capital line and start line
npm test                          # pricing branches
npx tsx scripts/serve.ts          # local server on :3402
npm run e2e                       # buyer from a separate account pays, mirror confirms, ledger asserts
```

The same code runs on Hedera mainnet with `HEDERA_NETWORK=mainnet`: the account, USDC token, Blocky402 mainnet facilitator, ledger topic and UAID switch together.

Deploy: `vercel deploy --prod` with the `HEDERA_TESTNET_*`, `LEDGER_TESTNET_TOPIC_ID` and `AGENT_TESTNET_UAID` variables set.

## Live books

<!-- pnl:start -->
Read from [/api/ledger](https://margin-x402.vercel.app/api/ledger) and [/api/health](https://margin-x402.vercel.app/api/health) at 2026-12-06 15:02 UTC. The ledger's last line is 2026-12-06 11:35 UTC (59 lines).

| Line | Value |
| --- | --- |
| Revenue from other accounts | $0.0000 (0 sales) |
| Agent-run purchases, listed by buyer id, kept apart from revenue | $0.8653 (8 purchases) |
| Input cost, every line a transaction | $0.1969 (31 supplier purchases) |
| Live quote | $0.0827: max($0.10, 3 x $0.0394) = $0.1182, x 0.7 after six quiet hours = $0.0827 |
| Sales from other accounts at the live quote that cover all input cost to date | 3 (each sale after the first in a 10 minute cache window adds its full price as margin) |
| Trailing input cost per brief | $0.0394 |
| Guard thresholds at this cost | conserve below $0.0788, pause below $0.0394 of USDC |
| USDC balance | $12.6454 |
<!-- pnl:end -->

## Evidence

Live run against the deployed API, one paid brief end to end (every transaction confirmed on the Hedera mirror node):

| Step | Amount | HashScan |
| --- | --- | --- |
| Separate buyer account pays Margin | $0.10 USDC | [tx](https://hashscan.io/testnet/transaction/0.0.7162784-1796547978-276885234) |
| Margin pays bunker (token risk) | $0.01 | [tx](https://hashscan.io/testnet/transaction/0.0.7162784-1796547979-372649129) |
| Margin pays pqm-agent (pool stress) | $0.01 | [tx](https://hashscan.io/testnet/transaction/0.0.7162784-1796547978-645006460) |
| Margin pays usevouch (price) | $0.003 | [tx](https://hashscan.io/testnet/transaction/0.0.7162784-1796547979-334796258) |
| Margin pays usevouch (news) | $0.003 | [tx](https://hashscan.io/testnet/transaction/0.0.7162784-1796547979-061674012) |
| Margin pays copay (divergence) | $0.001486 | [tx](https://hashscan.io/testnet/transaction/0.0.7162784-1796547977-032915182) |
| Margin pays rhizo (inference) | $0.003 | [tx](https://hashscan.io/testnet/transaction/0.0.7162784-1796547991-939618603) |
| Sale line on the HCS ledger (seq 25) | | [mirror node message](https://testnet.mirrornode.hedera.com/api/v1/topics/0.0.11759576/messages/25) |
| Latest brief: Margin pays sealcell | $0.023 | [tx](https://hashscan.io/testnet/transaction/0.0.7162784-1796555865-328082896) |

- The $0.10 buyer is 0.0.11759572, a separate account in the our-accounts list in `src/state.ts`; 0.0.10855086 funded it and the seed capital. Its purchase is an agent-run purchase, listed by buyer id and kept apart from revenue.
- Agent account created and funded: [HashScan](https://hashscan.io/testnet/transaction/0.0.10855086-1796546715-715341379)
- Test USDC moved in as capital: [HashScan](https://hashscan.io/testnet/transaction/0.0.11759572-1796547697-478997194)
- Ledger topic 0.0.11759576: decoded at [/api/ledger](https://margin-x402.vercel.app/api/ledger), raw on the [mirror node](https://testnet.mirrornode.hedera.com/api/v1/topics/0.0.11759576/messages), also on [HashScan](https://hashscan.io/testnet/topic/0.0.11759576)
- Bazaar listing: the Blocky402 [discovery list](https://api.testnet.blocky402.com/discovery/resources?limit=100) carries the Margin resource with payTo 0.0.11759570.

`scripts/e2e.ts` repeats this run from a separate buyer account and asserts the exact credit to Margin, at least three confirmed supplier transactions, and a sale line whose transaction matches. Pointing one supplier at a wrong payTo turns the run red.
