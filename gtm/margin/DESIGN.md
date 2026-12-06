# margin: design

What the user sees and does, screen by screen, and the visual system it uses.

## The core loop

A buyer agent calls GET /api/brief with a token query parameter set to an HTS token id, receives a 402 with x402 payment requirements and a signed price, pays in USDC or HBAR on hedera:testnet, and receives one composed brief: a BUY, CAUTION or AVOID call per item and the cost basis of every supplier input behind it. The human watching opens the ledger page and sees the same sale appear as revenue, the supplier purchases appear as cost, and the margin move, each line linked to HashScan. A second buyer inside the ten minute window gets the cached brief at near zero cost, and the margin widens.

## Screens

- **Ledger page (/)**. One page, two columns. The header names the agent: UAID with a copy button, agent account, HCS topic, and links to the UCP profile and agent card. Under it a money line shows revenue from other accounts, total cost, margin, rehearsal sales from our own account (struck through and not counted), and capital (not revenue).
- **Latest brief cost table**. Each brief is a group: the sale line on top, every supplier purchase under it with seller, price paid and HashScan link.
- **Ledger, newest first**. A tape of every buy and sale line read from the HCS topic.
- **Live price (side column)**. Current price, mode (open, conserve or paused), the reason in one sentence, average input cost, USDC balance, sales in the last hour and six hours, and the last five price decisions with their reasons.
- **Buy a brief (side column)**. The curl that returns 402 and the one command that pays and prints the brief.
- **Machine surfaces**. /.well-known/ucp and /.well-known/agent-card.json for buyer agents, /api/ledger and /api/health behind the page.

## States (empty, loading, error, success)

- Empty: "No briefs bought yet. The first sale lands here with each supplier line under it." and "Ledger is empty." Money figures show $0.0000.
- Loading: identity fields read "loading" until the first fetch lands; the footer reads "waiting for first read".
- Error: the footer stamp reads "ledger read retrying" while the page keeps the last good figures; the paid route answers 503 with a reason when the margin guard trips (price does not clear cost), when mode is paused, or when it is conserving and no cached brief exists.
- Success: a sale line appears in the tape within six seconds, the margin figure moves, and the stamp shows the read time in UTC.

## Visual system

A printed ledger, not a dashboard. Paper background (#f4f1ea), ink text (#1d1b17), rules in warm grey. Money in is green (#0b6b3a), money out is red (#a3321f), and those two colours carry only that meaning. Headings are small uppercase labels with a heavy underline, the header closes with a double rule like an accounting sheet. Figures, ids and code are monospace with tabular numerals so columns align; prose is a serif (Iowan Old Style, Palatino, Georgia). No charts, no gradients, no icons: the numbers and the HashScan links are the content. Refresh is every six seconds, so the page reads as a live tape.
