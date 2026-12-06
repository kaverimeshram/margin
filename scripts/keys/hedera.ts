// Hedera key custody for this project's own bot accounts. Never prints a private key.
// npx tsx scripts/keys/hedera.ts gen|status|associate|rehearse
import { readFileSync, writeFileSync, chmodSync, existsSync } from 'node:fs'
import { parse } from 'dotenv'
import { AccountId, Client, PrivateKey, TokenAssociateTransaction, TokenId, TopicCreateTransaction, TopicMessageSubmitTransaction, Hbar } from '@hiero-ledger/sdk'

const ENV = process.env.KEYS_ENV || new URL('../../.env', import.meta.url).pathname
const USDC = '0.0.456858'
const NETS = {
  mainnet: { p: 'HEDERA_', mirror: 'https://mainnet.mirrornode.hedera.com', client: () => Client.forMainnet() },
  testnet: { p: 'HEDERA_TESTNET_', mirror: 'https://testnet.mirrornode.hedera.com', client: () => Client.forTestnet() },
} as const
type Net = keyof typeof NETS

const read = (): Record<string, string> => (existsSync(ENV) ? parse(readFileSync(ENV)) : {})
function set(kv: Record<string, string>) {
  let text = existsSync(ENV) ? readFileSync(ENV, 'utf8') : ''
  for (const [k, v] of Object.entries(kv)) {
    const re = new RegExp(`^${k}=.*$`, 'm')
    text = re.test(text) ? text.replace(re, () => `${k}=${v}`) : text + (text && !text.endsWith('\n') ? '\n' : '') + `${k}=${v}\n`
  }
  writeFileSync(ENV, text, { mode: 0o600 })
  chmodSync(ENV, 0o600)
}
const key = (e: Record<string, string>, n: Net) => PrivateKey.fromStringECDSA(e[NETS[n].p + 'PRIVATE_KEY'].replace(/^0x/, ''))

async function account(n: Net, evm: string): Promise<any | undefined> {
  const r = await fetch(`${NETS[n].mirror}/api/v1/accounts/${evm}`)
  if (r.status === 404) return undefined
  if (!r.ok) throw new Error(`mirror ${n} ${r.status}`)
  return r.json()
}

function client(n: Net, e: Record<string, string>) {
  const c = NETS[n].client()
  c.setOperator(AccountId.fromString(e[NETS[n].p + 'ACCOUNT_ID']), key(e, n))
  c.setDefaultMaxTransactionFee(new Hbar(5))
  return c
}

async function gen() {
  const e = read()
  for (const n of Object.keys(NETS) as Net[]) {
    const p = NETS[n].p
    if (e[p + 'PRIVATE_KEY']) { console.log(n, 'key exists, kept', e[p + 'EVM_ADDRESS']); continue }
    const k = PrivateKey.generateECDSA()
    const evm = '0x' + k.publicKey.toEvmAddress()
    set({ [p + 'PRIVATE_KEY']: k.toStringRaw(), [p + 'KEY_TYPE']: 'ECDSA_SECP256K1', [p + 'EVM_ADDRESS']: evm, ...(e[p + 'ACCOUNT_ID'] === undefined ? { [p + 'ACCOUNT_ID']: '' } : {}) })
    console.log(n, 'generated', evm)
  }
  const e2 = read()
  if (!e2.HEDERA_NETWORK) set({ HEDERA_NETWORK: 'mainnet' })
  if (e2.LEDGER_TOPIC_ID === undefined) set({ LEDGER_TOPIC_ID: '' })
}

async function status() {
  const e = read()
  const out: any = {}
  for (const n of Object.keys(NETS) as Net[]) {
    const p = NETS[n].p
    const k = key(e, n)
    const evm = '0x' + k.publicKey.toEvmAddress()
    if (e[p + 'EVM_ADDRESS'] && e[p + 'EVM_ADDRESS'].toLowerCase() !== evm) throw new Error(`${n}: .env EVM address does not match key`)
    const a = await account(n, evm)
    if (!a) { out[n] = { evm, account: null }; continue }
    const onchainKey = a.key?.key ?? null
    if (onchainKey && onchainKey.toLowerCase() !== k.publicKey.toStringRaw().toLowerCase()) throw new Error(`${n}: on-chain key differs from .env key`)
    if (e[p + 'ACCOUNT_ID'] !== a.account) set({ [p + 'ACCOUNT_ID']: a.account })
    const usdc = (a.balance.tokens ?? []).find((t: any) => t.token_id === USDC)
    const rel = n === 'mainnet' ? await (await fetch(`${NETS[n].mirror}/api/v1/accounts/${a.account}/tokens?token.id=${USDC}`)).json() : null
    out[n] = { evm, account: a.account, hollow: !onchainKey, keyMatches: onchainKey ? true : 'hollow (alias matches)', hbar: Number(a.balance.balance) / 1e8, ...(n === 'mainnet' ? { usdcAssociated: !!rel?.tokens?.length, usdc: Number(usdc?.balance ?? rel?.tokens?.[0]?.balance ?? 0) / 1e6 } : {}), balanceAt: a.balance.timestamp }
  }
  console.log(JSON.stringify(out, null, 2))
  return out
}

async function associate() {
  const e = read()
  const id = e.HEDERA_ACCOUNT_ID
  if (!id) throw new Error('mainnet account not funded yet (run status after funding)')
  const rel: any = await (await fetch(`${NETS.mainnet.mirror}/api/v1/accounts/${id}/tokens?token.id=${USDC}`)).json()
  if (rel.tokens?.length) return console.log('USDC already associated', id)
  const c = client('mainnet', e)
  try {
    const r = await (await new TokenAssociateTransaction().setAccountId(id).setTokenIds([TokenId.fromString(USDC)]).execute(c)).getReceipt(c)
    console.log('associate', r.status.toString())
  } finally { c.close() }
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 3000))
    const j: any = await (await fetch(`${NETS.mainnet.mirror}/api/v1/accounts/${id}/tokens?token.id=${USDC}`)).json()
    if (j.tokens?.length) return console.log('USDC associated on mirror', id)
  }
  throw new Error('association never showed on mirror node')
}

async function rehearse() {
  const e = read()
  if (!e.HEDERA_TESTNET_ACCOUNT_ID) throw new Error('testnet account not funded yet')
  const c = client('testnet', e)
  try {
    let topic = e.LEDGER_TESTNET_TOPIC_ID
    if (!topic) {
      topic = (await (await new TopicCreateTransaction().setTopicMemo('specialist ledger rehearsal').execute(c)).getReceipt(c)).topicId!.toString()
      set({ LEDGER_TESTNET_TOPIC_ID: topic })
      console.log('topic created', topic)
    }
    const msg = JSON.stringify({ v: 1, ts: new Date().toISOString(), e: { k: 'decision', book: '1', action: 'pause', reason: 'testnet rehearsal' } })
    const resp = await new TopicMessageSubmitTransaction().setTopicId(topic).setMessage(msg).execute(c)
    const seq = Number((await resp.getReceipt(c)).topicSequenceNumber)
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 3000))
      const j: any = await (await fetch(`${NETS.testnet.mirror}/api/v1/topics/${topic}/messages/${seq}`)).json()
      if (j.message && Buffer.from(j.message, 'base64').toString() === msg) return console.log('HCS rehearsal OK', { topic, seq, consensus: j.consensus_timestamp })
    }
    throw new Error('message never showed on mirror node')
  } finally { c.close() }
}

const cmd = process.argv[2]
const fns: Record<string, () => Promise<unknown>> = { gen, status, associate, rehearse }
if (!fns[cmd]) { console.error('usage: hedera.ts gen|status|associate|rehearse'); process.exit(2) }
fns[cmd]().catch((err) => { console.error(String(err?.message ?? err)); process.exit(1) })
