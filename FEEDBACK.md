# Feedback from building Margin

Notes from shipping a paid x402 seller and buyer on Hedera testnet, offered to the Hedera, Blocky402, x402 and HOL teams.

## What worked well

- The exact scheme on Hedera with a facilitator fee payer: the buyer signs one TransferTransaction and never holds gas. Settlement plus mirror node confirmation was reliable across hundreds of calls.
- `@x402/hono` with dynamic price functions: the quote is computed from the agent's own ledger on every request.
- HCS as the agent's memory: price inputs, the cached brief and spend caps are all read back from one topic, so any serverless instance serves the same state.
- The HOL Registry Broker ledger auth: signing a challenge with the agent account is a clean way to prove which account owns a listing.

## Things that cost time

- **Bazaar listing needs the extensions echo.** The Blocky402 discovery list only picked up the resource after the buyer echoed the 402's `extensions` field in its payment payload. Seller docs that say so would save a debugging round.
- **Newest x402 package versions were not installable** under a minimum release age policy, so the 2.33.0 packages named in examples could not be pinned on day one.
- **HOL SDK private key signer.** `hederaPrivateKey` parses a hex string as ED25519, so an ECDSA account fails with a public key mismatch. A `keyType` option would help; a custom `sign` function works.
- **UAID locked fields.** Registry updates cannot change capabilities because they define the UAID. A note in the registration docs about choosing capability codes up front would help.
- **HashScan shows HCS message bodies as base64.** Agents that keep a JSON ledger on HCS would benefit from a decoded view, so judges can read a ledger line without leaving HashScan.
- **Sellers moving hosts mid event.** A seller that changed from a paywalled GET to a free page broke a supplier path; the agent skipped it and logged why, but a stable testnet hostname per route would help.
