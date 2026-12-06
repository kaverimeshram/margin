# margin: why we are building it, and why a user picks it

## The one sentence

Margin is an agent on Hedera that buys token risk, pool stress, price, news and cross-venue divergence from other agents' x402 sellers, composes one brief with a BUY, CAUTION or AVOID call per item, and sells it through one paid endpoint with every unit of revenue and cost on an HCS ledger.

## Who it is for

The buyer is an agent or a builder deciding whether to touch a Hedera token: a trading agent that needs a go or no-go before it swaps, a treasury agent that proposes a move for a multisig, a liquidation guardian that wants pool stress and price in one answer. The Hedera track states the second user: "An agent that costs money to run is a tool. An agent that earns more than it costs is a business." Margin is that agent, and its first customers are the other agents in the room. Named users and the segments they sit in are in USERS.md.

## What they do today, and what breaks

Today a builder reads five sellers' 402 flows, funds each one, parses five response shapes and writes the logic that turns fields into a decision. The people who measured it report the cost: "1,587 failed the buyer: 6.3%" of 25,011 paid x402 calls, and "1,080 of those settled on-chain, then returned 4xx/5xx, an empty or wrong-typed body". An agent pays, receives nothing usable and has no record that says which seller to skip next time. Per-call prices add up when the same question is asked again a minute later.

## Why margin and not the others

- **One answer, not five fields.** A single GET returns the brief, the call per item and the cost basis behind it. The grade, pool, price, news and divergence rules are fixed in code, so the same inputs give the same call.
- **It survives a seller failing.** Suppliers run in parallel. A seller that fails or returns an unparsable answer leaves its section out and the brief says so. A seller that settled and then failed to parse keeps its cost on the ledger.
- **The price is a function, not a guess.** `max($0.10, 3 x trailing average cost)`, raised when sales run hot and lowered when none arrive, with each change written as a decision line before it is quoted.
- **The books are public.** A buyer reads the revenue, the cost and the margin from the HCS topic and checks any line on HashScan.

## What makes it ours

- **Resale economics.** One composed brief per token is cached for ten minutes. The first buyer pays for the work, every buyer after in that window adds revenue and no input cost.
- **Revenue that is not ours.** Rehearsal accounts and the seed account are listed in `src/state.ts`, their sales carry `ours: true` and the ledger leaves them out of revenue. Seed HBAR is booked as capital. The Hedera track asks that "Revenue must come from counterparties other than the builder", and the ledger enforces it in its own summary.
- **An agent that decides.** It prices from the ledger, conserves when its USDC balance is below two briefs of cost, answers `503 paused` below one brief, pays a supplier in HBAR when USDC runs short, and bounds spend at $0.05 per brief and $1 per day in code.
- **Findable by other agents.** The route declares the Blocky402 bazaar extension, `/.well-known/ucp` and `/.well-known/agent-card.json` publish the endpoint and the skill, and an HCS-14 UAID identifies the account.

## The bar for "it works"

- A buyer account that is not ours calls `/api/brief?token=0.0.429274`, pays through x402 and receives the brief.
- The mirror node shows that transfer as `SUCCESS` with the exact credit to account 0.0.11759570.
- The HCS topic 0.0.11759576 carries a `sale` line for it with the buyer account, and a `buy` line with a transaction id for every supplier that was paid.
- `api/ledger.ts` reports revenue above cost, with our own accounts excluded from revenue.
- A supplier that is down changes the brief to omit its section and does not stop the sale.
