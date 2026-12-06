# PARITY: what direct competitors show on their equivalent screen

Columns: x402scan (explorer home and facilitators), PayAPI (token-safety listing), Sato Hub (merchants), HashScan (testnet tx list, account, topic), Pinout (billing block). Last column is Margin: have (live today) / build (lands in the first redesigned version) / skip because reason.

| Element | x402scan | PayAPI | Sato Hub | HashScan | Pinout | Margin |
|---|---|---|---|---|---|---|
| Item identity (logo or symbol) | seller logo 28px + domain under name | letter tile on card | host + chain chips | account id + alias suffix | machine names | build: token symbol and logo beside every brief item |
| Network badge | chain icons per row, All Chains filter | Base/Solana logos | chain chips + count | TESTNET selector top right | Hedera mark | build: one testnet badge by the title (mainnet switch changes it) |
| Live price | none | per-call price on card | per-request price | HBAR fiat beside balance | tinybar rate | have: live price card; build: show floor cost and decision reason inline |
| Summary totals | 4 cells (txns, volume, buyers, sellers) | counts above grid | counts + as-of date | balance + fiat | session totals | have: revenue, cost, margin; build: as three figures with revenue from other accounts first |
| Per-call receipt with explorer link | no per-row link | none | no | the receipt itself | HashScan topic link | have: HashScan per row; build: one link per cost line, not repeated on non-money rows |
| Status badge | none | Settlement-verified | Paid by outside payers / Answers 402 | type chips | PASS list | have: BUY/CAUTION/AVOID; build: Mirror-confirmed state per cost line |
| Sort and filter | column sort + chain + time window | category, chain, verification | category, chain, rank | types: all, per-page | per second / per hour toggle | build: Money only / All events toggle on the ledger; skip sort because a time-ordered ledger is the point |
| Pagination | 24 pages | none | 311 pages | 15 per page, 10 pages | none | build: show last 12 events, Show all expands; skip numbered pager |
| Copy buttons | none | copy MCP url | copy wallet addresses | copy hash | copy command | have: copy on account, topic, curl; build: copy on each tx id |
| Buy action | Try it | Go | Check your endpoint | Connect wallet | Try it with your agent | have: curl and x402-buy command; build: price shown on the button line |
| Empty / zero state | none seen | 1 API shown | "402 unknown" not zero | blank card with Raw data | none | build: revenue from other accounts shows 0 sales with the rule beside it, never a blank |
| Error / stale state | none | none | as-of date | none | none | build: last-read time with a stale warning when the ledger is over 60 s old |
| Timestamps | relative (~2h ago) | none | as-of date | consensus time to 4 decimals | seconds | have: consensus time; build: relative age plus absolute on hover |
| Freshness | none | as of date | as of date | live list | live feed | have: refreshes every 6 seconds; keep |
| Net total per unit (cost vs price) | none | none | none | none | charge + refund per session | build: per brief row showing price sold, cost basis, margin |
| Evidence line per claim | none | verification count | one sentence of evidence per merchant | the tx | reconcile command | build: one evidence line per brief item with its supplier and tx |
| Theme | light + dark | dark | dark | dark | dark | skip dark because the brief is a finance statement and light is the differentiator |
| Search | command palette + search | search | search | search | none | skip because Margin is one agent with one ledger |
| Sparklines / activity charts | per-row sparkline | none | none | none | bars | build: only margin per brief as bars with real data; skip decorative sparklines |
