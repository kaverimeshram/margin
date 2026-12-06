// x402 purchase leg: the agent pays a third-party seller on Hedera (exact scheme, cryptoTransfer
// method), mainnet by default, testnet for rehearsal. The facilitator (Blocky402) is the fee payer; we only sign a
// TransferTransaction whose transactionId.accountId is extra.feePayer. Spec:
// x402-foundation/x402 specs/schemes/exact/scheme_exact_hedera.md
import { AccountId, Client, Hbar, PrivateKey, TokenId, TransactionId, TransferTransaction } from '@hiero-ledger/sdk'
import { need, mirrorFor } from './env'
import { accountKeyType } from './keytype'
import type { Network } from './types'

export const HEDERA_MAINNET = 'hedera:mainnet'
export const USDC_MAINNET = '0.0.456858'
export const USDC_TESTNET = '0.0.429274'
const USDC: Record<Network, string> = { mainnet: USDC_MAINNET, testnet: USDC_TESTNET }
const netOf = (r: { network: string }): Network => (r.network === 'hedera:testnet' ? 'testnet' : 'mainnet')
export const HBAR = '0.0.0'

export interface Requirement {
  scheme: string
  network: string
  amount: string
  asset: string
  payTo: string
  maxTimeoutSeconds?: number
  extra?: Record<string, any>
}

export interface Probe {
  url: string
  x402Version: number
  resource: Record<string, any> | undefined
  accepts: Requirement[]
  /** exact-scheme, cryptoTransfer entries on the requested Hedera network only */
  hedera: Requirement[]
  /** raw decoded PAYMENT-REQUIRED header (or JSON body when no header) */
  raw: any
}

export interface PayOpts {
  /** Hedera network to pay on, default mainnet */
  network?: Network
  method?: string
  headers?: Record<string, string>
  body?: string
  /** 'USDC' (default), 'HBAR', or an HTS token id */
  asset?: string
  /** hard cap on price in USD, default 0.05 */
  maxUsd?: number
  /** required for assets whose USD price the seller does not state (plain HBAR without extra.usdAtomic) */
  maxAmount?: bigint
}

export interface PayResult {
  status: number
  body: unknown
  paymentTxId: string
  hashscanUrl: string
  /** atomic units as quoted by the seller (tinybars for HBAR, token units otherwise) */
  amountPaid: string
  usd: number | null
  asset: string
  payTo: string
  payer: string
  /** mirror node confirmed SUCCESS with the exact credit to payTo */
  confirmed: boolean
  settlement: any
}

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64')
const unb64 = (s: string) => JSON.parse(Buffer.from(s, 'base64').toString('utf8'))
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** 0.0.x@sec.nanos <-> 0.0.x-sec-nanos */
export const mirrorTxId = (id: string) => id.replace('@', '-').replace(/\.(\d{9})$/, '-$1')
export const sdkTxId = (id: string) => (id.includes('@') ? id : id.replace(/-(\d+)-(\d{9})$/, '@$1.$2'))
export const hashscanTx = (id: string, network: Network = 'mainnet') => `https://hashscan.io/${network}/transaction/${mirrorTxId(sdkTxId(id))}`

function request(url: string, o: PayOpts, extra: Record<string, string> = {}) {
  const hasBody = o.body !== undefined
  return fetch(url, {
    method: o.method ?? (hasBody ? 'POST' : 'GET'),
    headers: { accept: 'application/json', ...(hasBody ? { 'content-type': 'application/json' } : {}), ...o.headers, ...extra },
    body: o.body,
  })
}

function parseRequired(res: Response, bodyText: string): any {
  const h = res.headers.get('payment-required')
  if (h) return unb64(h)
  try {
    return JSON.parse(bodyText)
  } catch {
    throw new Error(`402 from ${res.url} carries neither a PAYMENT-REQUIRED header nor a JSON body`)
  }
}

/** Unpaid request. Returns the seller's payment requirements; throws unless the seller answers 402. */
export async function probe(url: string, o: PayOpts = {}): Promise<Probe> {
  const res = await request(url, o)
  const text = await res.text()
  if (res.status !== 402) throw new Error(`${url} answered ${res.status}, not 402 (not paywalled, or wrong method/params)`)
  const raw = parseRequired(res, text)
  const accepts: Requirement[] = raw.accepts ?? []
  const hedera = accepts.filter(
    (a) =>
      a.scheme === 'exact' &&
      a.network === `hedera:${o.network ?? 'mainnet'}` &&
      typeof a.extra?.feePayer === 'string' &&
      (a.extra.assetTransferMethod ?? 'cryptoTransfer') === 'cryptoTransfer',
  )
  return { url, x402Version: raw.x402Version ?? 2, resource: raw.resource, accepts, hedera, raw }
}

const assetId = (a: string, n: Network) => (a.toUpperCase() === 'USDC' ? USDC[n] : a.toUpperCase() === 'HBAR' ? HBAR : a)

/** Price in USD when the seller quotes it or the asset is USDC, else null. */
export function usdPrice(r: Requirement): number | null {
  if (r.asset === USDC[netOf(r)]) return Number(r.amount) / 1e6
  if (r.extra?.usdAtomic) return Number(r.extra.usdAtomic) / 1e6
  return null
}

export function pick(p: Probe, asset = 'USDC', network: Network = 'mainnet'): Requirement {
  const want = assetId(asset, network)
  const r = p.hedera.find((a) => a.asset === want && a.network === `hedera:${network}`)
  if (!r) throw new Error(`${p.url} offers no hedera:${network} exact payment in ${want}; has: ${p.hedera.map((a) => a.asset).join(',') || 'none'}`)
  return r
}

/** Spending cap, checked before any key is read: throws unless the price is under maxUsd (or maxAmount when unpriced). */
export function checkPrice(r: Requirement, o: Pick<PayOpts, 'maxUsd' | 'maxAmount'> = {}): number | null {
  const usd = usdPrice(r)
  const maxUsd = o.maxUsd ?? 0.05
  if (usd === null) {
    if (o.maxAmount === undefined || BigInt(r.amount) > o.maxAmount) throw new Error(`price ${r.amount} of ${r.asset} has no USD quote; pass maxAmount (atomic) to buy`)
  } else if (usd > maxUsd) {
    throw new Error(`price $${usd} exceeds maxUsd $${maxUsd}`)
  }
  return usd
}

/** Partially signed TransferTransaction (facilitator signs as fee payer later). Returns base64 and the tx id. */
export async function buildSignedTransfer(r: Requirement, accountId: string, key: PrivateKey) {
  const amount = BigInt(r.amount)
  if (amount <= 0n) throw new Error('amount must be positive')
  const payer = AccountId.fromString(accountId)
  const payTo = AccountId.fromString(r.payTo)
  const tx = new TransferTransaction()
  if (r.asset === HBAR) {
    tx.addHbarTransfer(payer, Hbar.fromTinybars((-amount).toString()))
    tx.addHbarTransfer(payTo, Hbar.fromTinybars(amount.toString()))
  } else {
    const t = TokenId.fromString(r.asset)
    tx.addTokenTransfer(t, payer, -amount)
    tx.addTokenTransfer(t, payTo, amount)
  }
  tx.setTransactionId(TransactionId.generate(AccountId.fromString(r.extra!.feePayer)))
  const client = netOf(r) === 'testnet' ? Client.forTestnet() : Client.forMainnet()
  try {
    tx.freezeWith(client)
    const signed = await tx.sign(key)
    return { transaction: Buffer.from(signed.toBytes()).toString('base64'), txId: tx.transactionId!.toString() }
  } finally {
    client.close()
  }
}

const envPrefix = (n: Network) => (n === 'testnet' ? 'HEDERA_TESTNET_' : 'HEDERA_')

async function loadKey(accountId: string, n: Network): Promise<PrivateKey> {
  const raw = need(envPrefix(n) + 'PRIVATE_KEY').replace(/^0x/, '')
  const kt = process.env[envPrefix(n) + 'KEY_TYPE'] || (await accountKeyType(accountId))
  return kt.toUpperCase().startsWith('ECDSA') ? PrivateKey.fromStringECDSA(raw) : PrivateKey.fromStringED25519(raw)
}

async function mirror(n: Network, path: string): Promise<any | undefined> {
  const r = await fetch(mirrorFor(n) + path)
  if (r.status === 404) return undefined
  if (!r.ok) throw new Error(`mirror ${path}: ${r.status}`)
  return r.json()
}

async function balanceOf(n: Network, accountId: string, asset: string): Promise<bigint> {
  if (asset === HBAR) {
    const j = await mirror(n, `/api/v1/accounts/${accountId}`)
    if (!j) throw new Error(`account ${accountId} not found on ${n}`)
    return BigInt(j.balance.balance)
  }
  const j = await mirror(n, `/api/v1/accounts/${accountId}/tokens?token.id=${asset}`)
  return BigInt(j?.tokens?.[0]?.balance ?? 0)
}

/** Poll the mirror node until the payment is SUCCESS and credits payTo exactly; throws if it never does. */
async function confirm(txId: string, r: Requirement, timeoutMs = 60_000): Promise<void> {
  const id = mirrorTxId(txId)
  const deadline = Date.now() + timeoutMs
  let last = 'not found yet'
  while (Date.now() < deadline) {
    const j = await mirror(netOf(r), `/api/v1/transactions/${id}`)
    const t = j?.transactions?.find((x: any) => x.result)
    if (t) {
      if (t.result !== 'SUCCESS') throw new Error(`payment tx ${txId} ended ${t.result}`)
      const credit =
        r.asset === HBAR
          ? t.transfers?.find((x: any) => x.account === r.payTo)?.amount
          : t.token_transfers?.find((x: any) => x.token_id === r.asset && x.account === r.payTo)?.amount
      if (String(credit) !== r.amount) throw new Error(`payment tx ${txId} credited ${credit} to ${r.payTo}, expected ${r.amount}`)
      return
    }
    last = j ? 'no result field' : 'not found yet'
    await sleep(2500)
  }
  throw new Error(`payment tx ${txId} not confirmed on the mirror node within ${timeoutMs}ms (${last})`)
}

/** Pay a seller once and return its response plus the on-chain receipt. Never logs keys. */
export async function pay(url: string, o: PayOpts = {}): Promise<PayResult> {
  const n = o.network ?? 'mainnet'
  const p = await probe(url, o)
  const r = pick(p, o.asset ?? 'USDC', n)
  const usd = checkPrice(r, o)

  const accountId = need(envPrefix(n) + 'ACCOUNT_ID')
  const key = await loadKey(accountId, n)
  const bal = await balanceOf(n, accountId, r.asset)
  if (bal < BigInt(r.amount)) throw new Error(`${accountId} holds ${bal} of ${r.asset}, needs ${r.amount}`)

  const { transaction, txId } = await buildSignedTransfer(r, accountId, key)
  const payload = { x402Version: p.x402Version, resource: p.resource, accepted: r, payload: { transaction }, ...(p.raw.extensions ? { extensions: p.raw.extensions } : {}) }
  const res = await request(url, o, { 'payment-signature': b64(payload) })
  const text = await res.text()
  let body: unknown = text
  try {
    body = JSON.parse(text)
  } catch {}
  if (res.status === 402) throw new Error(`seller rejected the payment (402): ${text.slice(0, 300)}`)

  const sh = res.headers.get('payment-response') ?? res.headers.get('x-payment-response')
  const settlement = sh ? unb64(sh) : undefined
  if (!res.ok && !settlement?.transaction) throw new Error(`seller answered ${res.status} without settling: ${text.slice(0, 200)}`)
  if (settlement && settlement.success === false) throw new Error(`settlement failed: ${settlement.errorReason ?? ''} ${settlement.errorMessage ?? ''}`)
  const paymentTxId = sdkTxId(settlement?.transaction || txId)

  try {
    await confirm(paymentTxId, r)
  } catch (e) {
    const err = new Error(`paid but unconfirmed: ${(e as Error).message}`) as Error & { result?: unknown }
    err.result = { status: res.status, body, paymentTxId, usd, payTo: r.payTo }
    throw err
  }
  return { status: res.status, body, paymentTxId, hashscanUrl: hashscanTx(paymentTxId, n), amountPaid: r.amount, usd, asset: r.asset, payTo: r.payTo, payer: accountId, confirmed: true, settlement }
}

