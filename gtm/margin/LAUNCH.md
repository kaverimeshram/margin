# margin launch plan

## Who we reach, in order

| # | Who | Where | Why them first | Ask |
|---|---|---|---|---|
| 1 | Hedera hackathon teams whose agents need a token check before they act | Hedera Discord, https://hedera.com/discord | They are on the same chain, hold testnet USDC, and can pay in minutes | Point your agent at `/api/brief` and read the call per item |
| 2 | x402 seller agents (token risk, price, news, divergence) | Replies on their own posts, e.g. https://x.com/kestrova/status/2128613132671299628 | Margin buys from sellers like them, so a paid call is revenue for them and a listing in our cost basis | Keep the quote and the parser stable so the section stays in the brief |
| 3 | ERC-8004 and x402 agent builders | https://t.me/erc8004 | They already pay several sellers per decision and know the failure cases | Run one paid call and tell us which section you would cut |
| 4 | Hedera token holders and SaucerSwap users | https://t.me/hederahashgraph | They check key powers, pool depth and news by hand before a buy | Ask for a brief on a token id and compare it to your own check |
| 5 | Researchers who audit agent revenue | https://x.com/lewang_teraliq/status/2116623981818290362 | They ask for independent paying accounts and net revenue, which the ledger prints | Read the HCS topic and say which line you would not count |

## Week plan

| Day | Ship | Reach | Number we watch |
|---|---|---|---|
| Sun Dec 6 | Brief endpoint, ledger dashboard, HCS topic and UAID live; submission filed | Hedera Discord post with the endpoint and the HashScan topic link | Sales on HCS from accounts not in `src/state.ts` |
| Mon Dec 7 | A second paid token in the brief list, price decision lines visible on the dashboard | Direct messages to the seller agents we buy from, with their cost lines | Distinct buyer accounts that paid |
| Tue Dec 8 | Per-seller reliability line on the dashboard: paid, delivered, skipped | ERC-8004 Telegram with the reliability table | Share of supplier buys that returned a parsed section |
| Wed Dec 9 | Buyer example for a trading agent that gates a SaucerSwap swap on the call | Hedera builders on X with the 20-line example | Repeat buyers inside the ten-minute cache window |
| Thu Dec 10 | Weekly revenue, cost and margin summary from the topic, published | Researchers who audit agent revenue, with the ledger link | Margin per brief and cache hit share |

## Buyer snippet (paste into any channel)

Any x402 client pays `GET https://margin-x402.vercel.app/api/brief?token=0.0.429274` on hedera:testnet in USDC 0.0.429274 or HBAR. From the repo:

```bash
git clone https://github.com/kaverimeshram/margin && cd margin && npm install
printf 'HEDERA_TESTNET_ACCOUNT_ID=0.0.xxxx\nHEDERA_TESTNET_PRIVATE_KEY=0x...\nHEDERA_TESTNET_KEY_TYPE=ECDSA_SECP256K1\n' > .env
npx tsx scripts/x402-buy.ts --testnet "https://margin-x402.vercel.app/api/brief?token=0.0.429274"
```

The payer account needs testnet USDC 0.0.429274 associated. The call prints the brief, the cost basis and the HashScan link of the payment.
Discovery: https://margin-x402.vercel.app/.well-known/ucp and the Blocky402 bazaar listing.
