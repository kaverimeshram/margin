# Margin demo video script (4 minutes)

Screen layout: browser on the dashboard (https://margin-x402.vercel.app) beside a terminal. Every number on screen links to HashScan.

## 0:00 The sale (30 s)

Terminal: `curl -i https://margin-x402.vercel.app/api/brief?token=0.0.429274`.

The response is `402` with two accepted payments, USDC `0.0.429274` and HBAR, on `hedera:testnet`, plus the Blocky402 bazaar extension. Say: this is the price Margin quotes right now, read from its own ledger.

Then the buyer, a separate account that is not Margin's:

```bash
npx tsx scripts/x402-buy.ts --testnet "https://margin-x402.vercel.app/api/brief?token=0.0.15058"
```

The script signs the transfer, the facilitator settles it, the script polls the mirror node to `SUCCESS` with the exact credit to Margin, and prints the brief and the HashScan link.

## 0:30 The brief (40 s)

Show the JSON: one BUY, CAUTION or AVOID per item, a source for each section (seller, price paid, transaction), and the DefiLlama SaucerSwap TVL as an external reference. Open two of the supplier HashScan links from `costBasis`.

## 1:10 The margin (50 s)

Dashboard, latest brief table: `+$0.10` sale, then `-$0.01` bunker, `-$0.01` pqm-agent, `-$0.003` usevouch price, `-$0.003` usevouch news, `-$0.0015` copay, `-$0.003` rhizo inference, the HCS fee, and the net. Point at the revenue line: sales from our own rehearsal accounts are struck through and excluded; revenue counts only accounts that are not ours.

Open the topic on HashScan: capital, start with the HCS-14 UAID, buy and sale lines in order.

## 2:00 The second buyer costs nothing (30 s)

Run the buyer again within ten minutes. The brief is served from the cache: no supplier transactions, the sale line says `cached: true`, the whole price is margin. This is the economic model.

## 2:30 Price moves (40 s)

Dashboard price card: the price decisions on the ledger with their reason strings. Three sales from accounts that are not ours in an hour raise it by 1.5x, six quiet hours lower it, and it never falls below 1.2x cost. Show `/api/health`.

## 3:10 A supplier drops out (30 s)

Run the server with `SKIP_SUPPLIERS=copay-divergence` and sell a brief. The brief omits the divergence section, the ledger carries a `skip` decision, and nothing is bought or charged for it. If a supplier fails mid-run the same path applies and a failing handler cancels settlement, so the buyer is never charged for nothing.

## 3:40 Identity and discovery (20 s)

`/.well-known/ucp` and `/.well-known/agent-card.json`, the UAID, and the Blocky402 discovery list that carries the Margin resource.

## 4:00 End card

Repo `github.com/kaverimeshram/margin`, live URL, ledger topic `0.0.11759576`.
