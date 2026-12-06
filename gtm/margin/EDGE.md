# margin: tools that put us ahead

swept: 2026-12-06

What shipped recently (SDKs, protocol features, precompiles, papers, APIs, models) that teams on the
default stack are not using. Each entry ends adopted, spiked, rejected with a reason, or candidate.
The default Hedera x402 stack, read from the closest rival repo (Turnstile package.json), is @x402/core, @x402/evm, @x402/fetch and @x402/hedera: a paid route and a buyer, nothing on discovery, signed receipts or identity.

### x402 Bazaar discovery extension (@x402/extensions 2.32.0)
https://github.com/x402-foundation/x402/tree/main/typescript/packages/extensions/src/bazaar
released: 2026-11-20
edge: Margin declares its input schema and output example in the 402 and echoes the extension in the payment payload, so the Blocky402 facilitator catalogues the route and buyer agents find it by query, with no directory listing to file by hand.
competitors: none found on Hedera. gh search code "declareDiscoveryExtension" returned 8 hits, x402-foundation/x402 plus unrelated repos; Turnstile (IpastorSan/turnstile) depends on @x402/core, evm, fetch, hedera only.
status: adopted src/server.ts

### @x402/hedera exact scheme on HTS tokens (2.32.0) and @x402/hono
https://github.com/x402-foundation/x402/blob/main/specs/schemes/exact/scheme_exact_hedera.md
released: 2026-11-20
edge: One Hono route quotes a dynamic USDC or HBAR price per request and settles on hedera:testnet in one signed transfer, so the price follows the ledger margin instead of a fixed number.
competitors: Turnstile and the ETHOnline Hedera entries use @x402/hedera ^2.25.0 with fixed prices; query gh search repos "hedera x402" returned 5 repos created since June.
status: adopted src/server.ts

### Signed offers and receipts (x402 offer-receipt extension)
https://github.com/x402-foundation/x402/tree/main/examples/typescript/clients/offer-receipt
released: 2026-03-12
edge: A JWS receipt signed by Margin's key proves a specific buyer paid for a specific brief, portable to any reputation system, and a tampered receipt fails verification. The spike signs an offer and a receipt for a Margin sale and rejects a forged payer.
competitors: none found. gh search code "createOfferReceiptExtension" returned only x402-foundation/x402 itself.
status: spike gtm/margin/spikes/offer-receipt/spike.mts (run: npx tsx gtm/margin/spikes/offer-receipt/spike.mts; prints PASS offer + receipt verify, PASS forged receipt rejected)

### HCS-14 universal agent id (@hashgraphonline/standards-sdk 0.1.192)
https://github.com/hashgraph-online/standards-sdk/releases/tag/v0.1.192
released: 2026-10-19
edge: Margin carries a UAID bound to its Hedera account, published in the agent card and UCP profile, so another agent can resolve who is selling before it pays.
competitors: PolyAgents lists HCS-14 identity but states its HCS and payment calls are simulated in the demo; no rival found that publishes a UAID next to a live paid route.
status: adopted scripts/identity.ts

### Universal Commerce Protocol profile (UCP 2026-01-11)
https://ucp.dev
released: 2026-01-11
edge: A /.well-known/ucp document lists the x402 payment handler, facilitator and payTo, so commerce agents that speak UCP can buy a brief without a custom integration.
competitors: none found among Hedera x402 repos. gh search repos "universal commerce protocol ucp" returned 5 retail demos, none on Hedera.
status: adopted src/profile.ts

### Hiero SDK 2.91.0
https://github.com/hiero-ledger/hiero-sdk-js/releases
released: 2026-11-09
edge: Topic submit, account and mirror reads for the HCS revenue and cost ledger run on the current Hiero SDK, so every buy and sale line is a consensus message anyone can read on HashScan.
competitors: default for Hedera builders; not an edge alone, the edge is the ledger built on it.
status: adopted src/ledger.ts

### DefiLlama protocol TVL API
https://api.llama.fi/protocol/saucerswap
released: 2026-12-06
edge: A second, independent source anchors the SaucerSwap TVL in each brief, so a supplier number that disagrees with the anchor is visible to the buyer. Date is the live read of the endpoint, which has no release date.
competitors: none found composing it into a paid Hedera brief.
status: adopted src/brief.ts

### Paying to Know: micro-transaction markets for verified information (paper)
https://arxiv.org/abs/2606.24783
released: 2026-06-23
edge: Argues that once x402 makes fractions of a cent payable, the scarce good is trustworthy decision-relevant information, sold a la carte with reputational scoring. Margin's per-item calls with a cost basis for every input are that shape.
competitors: none found implementing it.
status: candidate

### A402: binding payments to service execution (paper)
https://arxiv.org/abs/2603.01179
released: 2026-03-01
edge: Atomic service channels so payment finalizes only if the service ran correctly.
competitors: none found.
status: rejected needs TEE-assisted adaptor signatures and a channel protocol that Hedera x402 exact does not offer; Margin settles per call and records each supplier payment after a mirror node SUCCESS instead.

### AgentBank: banking on blockchain agentic payments (paper)
https://arxiv.org/abs/2611.32389
released: 2026-11-24
edge: Pooled backing and owner mandates cut idle agent liquidity by 52 to 77 percent in its experiments.
competitors: none found.
status: rejected a smart-contract treasury layer is a separate product from a seller of briefs; Margin's spend caps already live in src/state.ts.

### x402 batch-settlement payment channels
https://github.com/x402-foundation/x402/tree/main/examples/typescript/clients/batch-settlement
released: 2026-11-04
edge: Vouchers amortize settlement across many calls on EVM and Solana.
competitors: Turnstile depends on @circle-fin/x402-batching for its Arc rail.
status: rejected the 2026-11-04 change covers EVM and SVM schemes; there is no Hedera scheme to settle against.

## Sweep log

- npm view @x402/core @x402/extensions @x402/hedera @x402/hono time -> 4 packages, 2.32.0 on 2026-11-20 and 2.33.0 on 2026-12-01; @x402/hedera first published 2026-05-25
- npm view @hashgraphonline/standards-sdk @hiero-ledger/sdk time -> 0.1.192 on 2026-10-19, 2.91.0 on 2026-11-09
- gh search repos "x402 hedera" --created ">180d" -> 1 hit, holyaustin/x402-hedera-agent, a pay-per-call demo
- gh search repos "hedera x402" --sort updated -> 6 hits, all created since 2026-09 (vouch, marketspace, assay, darwinpool, scope402, AgentRIA); none compose a priced brief
- gh search repos "blocky402" -> 5 hits, hedera-x402-paid-lookup and aivy-parametric-pool among them, single-endpoint sellers
- gh search code "@x402/extensions" -> 8 hits, x402-foundation/x402, coinbase/cdp-sdk, daydreamsai/lucid-agents, none a Hedera seller
- gh search code "declareDiscoveryExtension" -> 8 hits, no Hedera seller
- gh search repos "universal commerce protocol ucp" --created ">180d" -> 5 hits, retail demos
- gh search repos "hcs-14 uaid" -> 0 hits; spec read at hashgraph-online/hiero-consensus-specifications docs/standards/hcs-14.md
- gh api x402-foundation/x402 commits on offer-receipt and scheme_exact_hedera paths -> first commits 2026-03-12 and 2026-02-06
- arXiv API all:x402 sorted by submittedDate -> 4 hits, SoK trust boundaries (2026-12-02), AgentBank (2026-11-24), Agent Money Benchmark (2026-11-21), Signed Valid and Unauthorized (2026-11-18)
- arXiv API all:"agentic payments" -> 4 hits, AgentBank (2026-11-24) read and rejected above
- arXiv API all:"agent commerce" AND micropayment -> 1 hit, A402 (2026-03-01)
- arXiv API all:"cost of information" AND agents AND markets -> 1 relevant hit, Paying to Know (2026-06-23)
- dr showhn "x402 agent" -> 81 hits, 20 read; none on Hedera, none composing and reselling a brief
- social search "just shipped x402 hedera" -> results include Batas (ETHOnline 2026), x402 via Blocky402 plus HCS audit trail, a trading and payments entry, not a brief seller
- Competitor stacks: IpastorSan/turnstile package.json -> @x402/core, evm, fetch, hedera ^2.25.0, @circle-fin/x402-batching; no bazaar or offer-receipt imports
- node gtm/margin/spikes/offer-receipt/spike.mts -> 2 PASS lines, including a forged receipt rejected
