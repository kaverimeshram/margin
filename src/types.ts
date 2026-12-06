// Cross-module contract, frozen by the tech lead. Modules import from here and never edit it.
// Ask the lead for a change instead of redefining a type locally.
export type Network = 'mainnet' | 'testnet'

export type CostCat = 'hcs' | 'inference' | 'probe' | 'gas' | 'supplier'

/** One HCS ledger line. Keep each under 1000 bytes serialized. */
export type Entry =
  /** Rehearsal or owner funding moved into the Margin account. Never revenue. */
  | { k: 'capital'; source: string; hbar?: number; usdc?: number; tx: string; note: string }
  | { k: 'start'; account: string; uaid?: string; endpoint?: string; note?: string }
  /** One settled supplier purchase, mirror-confirmed before its answer is used. */
  | { k: 'buy'; supplier: string; payTo: string; usd: number; asset: string; tx: string; hashscan: string; brief: string }
  /** One settled sale of a brief. ours = the buyer is one of our own accounts (never counted as revenue). */
  | { k: 'sale'; buyer: string; usd: number; asset: string; amount: string; tx: string; hashscan: string; ours: boolean; token: string; brief: string; cached: boolean }
  | { k: 'cost'; cat: CostCat; usd: number; tx?: string; note?: string }
  /** One composed brief: z = base64(gzip(JSON {text, data})). Cached and resold to every buyer for BRIEF_TTL_MS. */
  | { k: 'brief'; id: string; token: string; z: string; costUsd: number; sections: string[] }
  /** Pricing and spend decisions: every price change, conserve, shutdown, resume. */
  | { k: 'decision'; action: 'price' | 'conserve' | 'shutdown' | 'resume' | 'skip'; priceUsd?: number; reason: string }

export interface AppendResult {
  seq: number
  tx: string
  feeUsd: number
}

/** HCS ledger writer. Live: src/ledger.ts openLedger(). */
export interface LedgerWriter {
  readonly topicId: string | null
  append(e: Entry): Promise<AppendResult>
  close(): Promise<void>
}

/** A purchase settled on Hedera and confirmed on the mirror node. */
export interface Paid<T> {
  value: T
  usd: number
  tx: string
  hashscan: string
  seller: string // payTo account
}
