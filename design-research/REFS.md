# REFS: Margin public ledger / agent statement

Screen type: live public ledger, light, dense, finance-grade. Captures made with refshot.py in the deepsurge profile on 2026-12-06. Row heights below are measured from the 1440 captures (native pixels); font, size, tracking, leading, colour and radius come from the matching .tokens.json.

## x402scan: ecosystem home, the direct x402 explorer

What it is: the x402 block explorer and marketplace, the screen a judge opens first to compare any x402 seller. PNG: design-research/refs/x402scan-1440.png (mobile: design-research/refs/x402scan-390.png).
Steal: a 4-cell summary strip (Transactions 8.41M, Volume $2.13M, Buyers 40K, Sellers 13K) where the value is Geist 24px/700 with -0.6px tracking, lh 32px, and the label is Geist 14px/400 grey above it. Table header row is a flat tinted band, body rows are 74px tall with a 6px-radius ghost "Try it" button right-aligned, and every number column is right-aligned monospace-ish and ends in a relative time ("~2h ago"). Page bg lab(98.84) near-white, h1 Geist Mono 36px/700, radius 0 on structure and 6px on controls only.
Numbers: abbreviated K/M in cards, exact cents in rows ($83.68K, $16.60K). Empty state: not seen. Primary action: blue "Add your API" top right, one per screen.
Do NOT take: the 178px tall stat cards that are mostly empty space, the per-row sparkline (decoration on a 30 day volume), the all-chains filter that Margin does not need.

## x402scan: facilitators table, dense data rows with a chart above

What it is: a sub-screen listing facilitators with transactions, volume, sellers, buyers and latest. PNG: design-research/refs/x402scan-facil-1440.png.
Steal: the density. Rows are only 33px tall against 74px on the home table, columns are Chain, Transactions (sorted, arrow), Volume, Sellers, Buyers, Latest, with Geist Mono for the digits and Geist 14px/500 for names, 6px radius on the card, header band tinted. Above it a two-tab summary (Transactions 292,541 and Amount $9.36K) where the active tab is underlined 2px blue and the number is Geist about 32px/700; the stacked bar chart below is the only chart and shares the tab. One filter, "Past 24 Hours", top right.
Numbers: thousands separators in the table, K suffix only in the tab. Empty state: not seen. Action: none, the page is read-only.
Do NOT take: the 360px empty chart canvas, the purple bar chart palette.

## PayAPI Market: Hedera token safety search results

What it is: the agent-API marketplace result page for the query "hedera token safety", the closest listed seller to Margin's job (a Hedera token safety and liquidity verdict at $0.005 per call). PNG: design-research/refs/payapi-token-1440.png (mobile: design-research/refs/payapi-token-390.png).
Steal: per-item price in monospace ("$0.005 / call"), a "Settlement-verified" green label with a chain logo pair, and a left filter rail with live counts (Base 5,398, Solana 840, Algorand 6) at 13px/600. Cards use 8px radius, bg rgb(20,22,26), h1 Source Serif 4 44px/600 with -1.1px tracking, body IBM Plex Sans 16px, input 18px with 10px radius. Verification is a first-class filter, not decoration.
Numbers: counts beside every filter, price at the card foot with the Go button. Empty state: "1 API shown" with 4,188 verified of 5,410 listed stated above the grid. Action: Go arrow button 13px/600.
Do NOT take: the SEO link wall, the promo banners, the dark sidebar, the card-in-panel nesting.

## Sato Hub x402 merchants: evidence-ranked seller list

What it is: a directory of 4,653 x402 merchants ranked by what was observed on chain. PNG: design-research/refs/satohub-1440.png.
Steal: every row states its evidence in one line ("Paid by 7 outside payers in the 7 days to 2026-12-06 (Base, exact read)", "Answers 402") and the page headline spells the counting rule out; this is the same idea as Margin's revenue from other accounts only. Row heading is JetBrains Mono 18px/700 with -0.45px tracking, section head Space Grotesk 15px/600 with -0.375px, body Inter 16px/400 lh 24px, bg rgb(7,9,14), controls 6px to 8px radius. Rank numbers #1 to #15 in a left gutter, a List/Grid/Table view switch, as-of date beside the count.
Numbers: counts with units and a date, never a bare figure. Empty state: "402 unknown" is printed as unknown, not zero. Action: Check your endpoint.
Do NOT take: the hex-grid dark background, the cyan and green glow, the pill chips for every category (35 chips).

## HashScan testnet transactions: the receipt list a judge clicks into

What it is: the Hedera explorer list where every Margin row will be verified. PNG: design-research/refs/hashscan-txs-1440.png (mobile: design-research/refs/hashscan-txs-390.png).
Steal: rows 55px tall, columns ID, Type, Content, Time, with the transfer rendered as a sentence-like flow "0.0.19264 ⟶ 122.96057001 WHBAR ⟶ 0.0.15057" so cost and counterparty read left to right in one line. Time shows the sub-second tail in a dimmer weight (4:09:55.7912 PM) so the seconds scan first. Body Inter 14px/400 lh 21px on bg rgb(19,19,19), links Styrene A 14px grey rgb(162,162,162), type chip orange rgb(255,77,0) with 24px radius, 15 per page.
Numbers: token symbol coloured as the only accent inside the row. Empty state: none. Action: per-page select and numbered pager.
Do NOT take: the all-orange type chips on every row (status pills everywhere), the mobile layout that stacks ID/TYPE/CONTENT/TIME labels at 390 and cuts the value at the edge.

## HashScan account and topic summary: the real Margin ledger pages

What it is: the summary pages for account 0.0.11759570 (balance 38.45157042 ℏ, $1.87328) and topic 0.0.11759576 (memo "margin ledger: sales, supplier buys, costs, decisions"). PNGs: design-research/refs/hashscan-acct-1440.png and design-research/refs/hashscan-topic-1440.png.
Steal: label and value in two columns, labels 12px caps grey at x=65px, values at x=299px, rows 34px apart, with the fiat figure next to the native balance in the accent orange, and a hairline under the card title. The topic memo line states in one sentence what the ledger is for, which Margin can echo as the ledger caption. Body Inter 14px/400 lh 21px, bg rgb(19,19,19), card radius about 16px.
Numbers: native amount then fiat in accent. Empty state: the topic card shows a large blank area with only "Raw data" in the corner. Action: Raw data link.
Do NOT take: dark chrome, the 160px diagonal logo watermark behind the title, the wallet connect button.

## Pinout: Hedera x402 compute seller, the closest rival story with a billing receipt section

What it is: a marketing page, but its "See exactly what you paid for" block is a live table of settled sessions read from Hedera with a HashScan topic link and a reconcile command. PNG: design-research/refs/pinoutclub-1440.png (landing, so used only for the billing block).
Steal: the billing block pairs a charge column and a refund column per session (a "back" figure per session) so net cost is the row's last figure, and below it a 5-line "verified from the mirror node" check list. Type is ABC Diatype: h1 56px/500 lh 67.2px, h2 24px/500, body 18px lh 27.9px, bg rgb(6,4,13), controls 6px radius. A price table lists tinybars per second with 12 machine rows.
Numbers: tinybar rates and cents side by side. Empty state: not seen. Action: Try it with your agent, a single purple button.
Do NOT take: the purple gradient hero, glow, 3D illustrations, dark neon mood (a judge will see these as the rival's skin, not the finance bar).

## DefiLlama protocol page: the income statement block

What it is: Aave on DefiLlama, with a Key Metrics list and an "Income statement for Aave" table plus a Sankey of revenue, cost of revenue, gross profit and earnings. PNG: design-research/refs/defillama-1440.png.
Steal: the statement shape. Rows are Gross Protocol Revenue, Cost of Revenue, Gross Profit, Incentives, Earnings, with Quarterly columns Q4 2026 to Q2 2025 and a monthly/yearly switch, so revenue minus cost equals margin is read down a column. Inter 14px/400 lh 20px, h2 14px/600, h3 14px/500 grey rgb(198,198,198), bg rgb(9,11,12), controls 6px radius, key-metric labels left and tabular values right. Sub-rows are indented under their parent.
Numbers: signed, abbreviated ($142.83M, $26.74K), no trend decoration in the table. Empty state: dash. Action: Hourly/Daily/Quarterly/Cumulative switch.
Do NOT take: the dense 700px-wide page, the dark Sankey, the ad-like Buy AAVE panel.

## Our World in Data grapher: a verdict series with its source line attached

What it is: the life-expectancy chart page where the chart, its definition, data source, last-updated date and download sit in one frame. PNG: design-research/refs/owid-1440.png.
Steal: provenance directly under the figure: "Data source: ...", "Last updated 2025-10-22", "Next expected update 2027-01-06", CC BY, and a Download tab with the raw CSV URL, which maps to Margin showing the HCS topic and the mirror REST URL for every number. Headline Playfair Display 25px/600 lh 30px, small caps label Lato 12px/900 with 1.2px tracking, body Lato 15px lh 19.3px, white bg, lnum on, no radius on content. The right rail is a selectable list with a coloured swatch and the current value right-aligned (Oceania 79.1).
Numbers: aligned in the list with the entity colour as swatch. Empty state: skeleton grey blocks while loading. Action: Table/Map/Line/Bar tab row.
Do NOT take: the donate banner, the navy footer, the related-chart skeleton grid.

## Morningstar fund quote: a verdict and its evidence on one screen

What it is: the SPY quote page with Medalist Rating, Takeaways (Strategy type, Concentration, Style), Returns table and top-10 holdings. PNG: design-research/refs/morningstar-1440.png.
Steal: a short per-item "Takeaways" row of 3 labelled sentences (label bold, then one line of evidence) which is the pattern for BUY/CAUTION/AVOID per brief item, plus a Returns table with the investment row first and category and index rows below it for comparison, mirroring price versus cost basis. Display face MorningstarIntrinsicDisplay h1 33.18px/500 lh 36.05px, body 16px/300, h3 14px/500, 1px radius buttons, ink rgb(26,25,24).
Numbers: negative returns in red, quartile as a small icon, percent to 2 decimals. Empty state: locked panels with an upgrade button. Action: Actions menu and an Unlock button.
Do NOT take: the ad slots, the paywalled Medalist tile, the three bordered Pillar cards.

## Hyperliquid trade screen: live prices as the only colour in a dense light-less ledger

What it is: the BTC-USDC trading screen with a ticker strip, order book and a positions table. PNG: design-research/refs/hyperliquid-1440.png.
Steal: the order-book row at 25px height, 12px type, three right-aligned numeric columns (Price, Size, Total) where only price is coloured, and the header strip of Mark, Oracle, 24h Change, 24h Volume, Open Interest in a single 12px line with a thin underline on the labels. The positions table states its empty state in one plain line: "No open positions yet". Body bg rgb(13,23,28), buttons rgb(80,210,193) with 8px radius and a 12px label, font OurFont 12px/400 lh 15px.
Numbers: fixed decimals aligned per column. Empty state: one line. Action: one teal Connect button.
Do NOT take: dark mode (Margin is light), the announcement toast, candle chart.

## Wise price estimator: fees included in the amount, shown as one line

What it is: the Wise send-money card and the Estimated fees block, a cost-basis-versus-price statement for a single transfer. PNG: design-research/refs/wise-fees-1440.png.
Steal: a calculator card where "You send exactly 25,000.00" and "Recipient gets 29,893.37" are 52px Wise Sans inputs on one axis, with a single "Total fees Included in GBP amount 77.85 GBP" row and a quiet "volume discount 4.92 GBP" chip under it. Below, "Average fee 0.33%" sits over a bar that runs from 0.16% to 0.33%, so margin per unit is a percent plus a bar. Inter 18px/600 with -0.108px tracking, h2 45.46px/600 with -1.36px tracking, 9999px pill buttons, ink rgb(14,15,12), lime accent rgb(22,51,0).
Numbers: exact to the penny, fee as a line item not a headline. Empty state: not seen. Action: one full-width Send money button.
Do NOT take: the 89px Wise Sans display headline, lime wash, coin illustration, rounded card stack.

## Etherscan transaction details: the receipt a buyer pastes into a dispute

What it is: a single transaction page, label column left, value right, with from, to, value, fee and timestamp. PNG: design-research/refs/etherscan-tx-1440.png.
Steal: label and value rows each about 39px apart, labels with a help glyph in Roboto 14.5px/400 lh 21.7px grey rgb(108,117,125), values dark rgb(33,37,41), the hash with an inline copy icon, "Block confirmations" and fiat in small neutral badges next to the amount (Transaction Fee 1.05 ETH [$1,483.52]). Timestamp offers a relative and an absolute time ("4139 days ago", "Aug-07-2015 03:30:33 AM +UTC") with a UTC selector. Cards 8px radius on rgb(248,249,250).
Numbers: full precision in the value, USD in a chip. Empty state: Private Note shows a login prompt. Action: Click to show more.
Do NOT take: the ad block in the Sponsored row (a 100px empty gap), the footer.

