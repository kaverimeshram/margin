# margin: what users said they want

One block per piece of evidence. The quote is verbatim from the URL; `gtm verify` fetches it.
Minimums: 3 X authors, 2 Reddit/HN/forum threads, 2 blogs or newsletters, 1 paper.

### Buyers judge a paid data call by whether it improves a decision for more than it costs
https://x.com/0xkenyaz/status/2127953146991296931
> So the question isn't whether an agent can pay for data. It's whether each paid call improves a decision by more than it costs.
who: @0xkenyaz
date: 2026-12-02
means: margin sells one finished brief with a BUY, CAUTION or AVOID call per item, so the buyer pays once for a decision input instead of five calls for raw fields.

### Agent commerce is judged on independent paying customers and net revenue
https://x.com/lewang_teraliq/status/2116623981818290362
> Independent paying organizations, not just wallet addresses. Net revenue after incentives and refunds.
who: @lewang_teraliq
date: 2026-10-31
means: the HCS ledger counts revenue only from accounts that are not ours, marks our own rehearsal sales `ours: true`, and books seed funds as capital.

### A paid service has to cost less to fulfil than it earns
https://x.com/lewang_teraliq/status/2115543912400179701
> A service that charges one cent but costs two cents to fulfill isn't a great business. It's an automated way to lose money.
who: @lewang_teraliq
date: 2026-10-28
means: margin caches each composed brief for ten minutes so every buyer after the first adds revenue and no input cost, and the ledger shows cost per brief next to price.

### Buyers want proof of payment on the record, and a spending cap
https://x.com/EdrinValecrest/status/2128714354388349116
> That's why I'd always pair records with a spending cap, and why proof of payment is the field I'd trust most.
who: @EdrinValecrest
date: 2026-12-04
means: every supplier buy and every sale is a mirror-confirmed line on HCS with its transaction id, and spend is capped per brief and per day in code.

### Agent builders do not want a separate top-up and key for every service
https://news.ycombinator.com/item?id=50479296
> And you can only pay for few cents, no need to top-up a full 5$ min for each services.
who: ygouzerh
date: 2026-11-13
means: one x402 endpoint answers a token query with the work of five sellers behind it; the buyer holds one payment path, margin holds the rest.

### Per-call search prices look expensive to agent builders at volume
https://news.ycombinator.com/item?id=50479354
> A lot of basic ChatGPT sessions can easily do 30 web searches , which would already cost $0.15
who: the_duke
date: 2026-11-13
means: margin sells the same composed brief to many buyers and pays its sellers once per ten-minute window, which lowers the buyer's price per decision.

### Paying buyers lose money to sellers that settle and then fail to deliver
https://www.reddit.com/r/ethdev/comments/1y2k50x/we_paid_25011_x402_api_calls_on_base_with_our_own/
> 1,587 failed the buyer: 6.3%, 95% Wilson interval 6.0% to 6.7% ... 1,080 of those settled on-chain, then returned 4xx/5xx, an empty or wrong-typed body
who: u/biryaniAssasin
date: 2026-11-22
means: margin fans out with Promise.allSettled, omits a section whose seller fails, keeps the cost line of a seller that settled and failed to parse, and discloses skipped sections in the brief.

### Usage-based pricing for the inputs agents consume
https://blog.cloudflare.com/monetization-gateway/
> The natural unit of payment for software is the request, the token, or the outcome, not the seat or the month.
who: Cloudflare Blog
date: 2026-07-01
means: margin prices the outcome, one risk brief per token, from a function of trailing cost, not per field and not per seat.

### Agents pay per request with no account and no API key
https://brave.com/blog/search-api-agentic-payments/
> Since each request carries its own payment, a Brave Search API account is no longer needed to use the service.
who: Brave Search API
date: 2026-11-12
means: GET /api/brief answers 402 with x402 requirements and any x402 client pays and reads, with no signup.

### Agents that spend on data for financial decisions fall for seller traps
https://arxiv.org/abs/2611.28610
> Nine fell for a seller's trap at least once; repeat charges and above-list quotes accounted for 79% of scam events.
who: Agent Money Benchmark authors
date: 2026-11-21
means: margin's buyer side probes the quote first, refuses a price above the supplier cap in `src/suppliers.ts`, and confirms each transfer on the mirror node before it books the buy.

### Settlement counts are not adoption
https://arxiv.org/abs/2607.12575
> Settlement count measures manufacturability, not adoption.
who: How Agentic Is Agentic Commerce authors
date: 2026-07-14
means: the only revenue margin reports is from independent paying accounts, readable on HashScan, with our own accounts listed and excluded.
