import {
  Client,
  PrivateKey,
  TopicCreateTransaction,
  TopicMessageSubmitTransaction,
  Hbar,
} from '@hiero-ledger/sdk'
import { mirrorFor, rfetch } from './env'
import type { Entry as LiveEntry, LedgerWriter, Network } from './types'

export type Entry = LiveEntry

export interface Stored {
  seq: number
  ts: string
  e: Entry
  topicId: string
  hashscan: string
}

export function makeClient(accountId: string, privateKey: string, keyType: 'ED25519' | 'ECDSA_SECP256K1'): Client {
  const key = keyType === 'ED25519' ? PrivateKey.fromStringED25519(privateKey.replace(/^0x/, '')) : PrivateKey.fromStringECDSA(privateKey.replace(/^0x/, ''))
  const c = Client.forMainnet()
  c.setOperator(accountId, key)
  c.setDefaultMaxTransactionFee(new Hbar(5))
  return c
}

export async function createTopic(client: Client, memo: string): Promise<string> {
  const tx = await new TopicCreateTransaction().setTopicMemo(memo).execute(client)
  const rc = await tx.getReceipt(client)
  return rc.topicId!.toString()
}

const HBAR_USD_FN = { current: 0 }
export const setHbarUsd = (p: number) => (HBAR_USD_FN.current = p)

/** Submit one ledger entry, wait for consensus, return the stored record and the HBAR fee paid in USD. */
export async function append(client: Client, topicId: string, e: Entry | LiveEntry): Promise<{ tx: string; feeUsd: number; seq: number }> {
  const payload = JSON.stringify({ v: 1, ts: new Date().toISOString(), e })
  if (Buffer.byteLength(payload) > 1000) throw new Error('ledger entry exceeds 1000 bytes')
  const resp = await new TopicMessageSubmitTransaction().setTopicId(topicId).setMessage(payload).execute(client)
  const rec = await resp.getRecord(client)
  const feeHbar = rec.transactionFee.toTinybars().toNumber() / 1e8
  return { tx: resp.transactionId.toString(), feeUsd: feeHbar * HBAR_USD_FN.current, seq: Number(rec.receipt.topicSequenceNumber) }
}

export const topicEnv = (n: Network) => (n === 'testnet' ? 'LEDGER_TESTNET_TOPIC_ID' : 'LEDGER_TOPIC_ID')

/** HCS ledger writer on the network's topic (LEDGER_TOPIC_ID / LEDGER_TESTNET_TOPIC_ID), paid by the bot account. */
export async function openLedger(network: Network): Promise<LedgerWriter> {
  const topicId = process.env[topicEnv(network)]
  if (!topicId) throw new Error(`${topicEnv(network)} is empty in .env: run npm run ledger:init -- ${network}`)
  const { hederaClient } = await import('./client')
  const { client } = await hederaClient(network)
  return {
    topicId,
    append: (e) => append(client, topicId, e),
    async close() {
      client.close()
    },
  }
}

export async function readTopic(topicId: string, network: Network = 'mainnet'): Promise<Stored[]> {
  const out: Stored[] = []
  const MIRROR = mirrorFor(network)
  let url: string | null = `${MIRROR}/api/v1/topics/${topicId}/messages?limit=100&order=asc`
  while (url) {
    const r = await rfetch(url)
    if (!r.ok) throw new Error(`mirror topic read ${r.status}`)
    const j: any = await r.json()
    for (const m of j.messages ?? []) {
      try {
        const body = JSON.parse(Buffer.from(m.message, 'base64').toString('utf8'))
        out.push({ seq: m.sequence_number, ts: body.ts, e: body.e, topicId, hashscan: `https://hashscan.io/${network}/transaction/${m.consensus_timestamp}` })
      } catch {
        /* non-ledger message */
      }
    }
    url = j.links?.next ? MIRROR + j.links.next : null
  }
  return out
}

export interface Summary {
  sales: number
  salesFromOthers: number
  /** revenue counts only sales where ours is false */
  revenueUsd: number
  ourSalesUsd: number
  buys: number
  costUsd: number
  costByCat: Record<string, number>
  marginUsd: number
  capitalUsd: number
}

export function summarize(rows: { e: Entry }[]): Summary {
  const s: Summary = { sales: 0, salesFromOthers: 0, revenueUsd: 0, ourSalesUsd: 0, buys: 0, costUsd: 0, costByCat: {}, marginUsd: 0, capitalUsd: 0 }
  const cost = (cat: string, usd: number) => {
    s.costUsd += usd
    s.costByCat[cat] = (s.costByCat[cat] ?? 0) + usd
  }
  for (const { e } of rows) {
    if (e.k === 'sale') {
      s.sales++
      if (e.ours) s.ourSalesUsd += e.usd
      else {
        s.salesFromOthers++
        s.revenueUsd += e.usd
      }
    } else if (e.k === 'buy') {
      s.buys++
      cost('buy', e.usd)
    } else if (e.k === 'cost') cost(e.cat, e.usd)
    else if (e.k === 'capital') s.capitalUsd += e.usdc ?? 0
  }
  s.marginUsd = s.revenueUsd - s.costUsd
  return s
}
