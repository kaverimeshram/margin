// HCS-14 universal agent id for the bot account, derived with @hashgraphonline/standards-sdk from the agent's
// canonical data (name, version, protocol, native Hedera account). Writes AGENT_UAID to .env; the agent's
// first ledger line (`start`) publishes it on the HCS topic. npx tsx scripts/identity.ts [mainnet|testnet]
import { createUaid, parseHcs14Did } from '@hashgraphonline/standards-sdk'
import { setEnv } from '../src/env'
import { mirrorAccount } from '../src/balances'
import type { Network } from '../src/types'

async function main() {
  const network = (process.argv[2] ?? 'mainnet') as Network
  const p = network === 'testnet' ? 'HEDERA_TESTNET_' : 'HEDERA_'
  const ref = process.env[p + 'ACCOUNT_ID'] || process.env[p + 'EVM_ADDRESS']
  if (!ref) throw new Error(`${p}ACCOUNT_ID and ${p}EVM_ADDRESS are empty in .env`)
  const acct = await mirrorAccount(ref, network)
  if (!acct) throw new Error(`${network} account ${ref} not on the mirror node yet`)
  const uaid = await createUaid(
    { registry: 'hol', name: 'margin', version: '1.0.0', protocol: 'hcs-10', nativeId: `hedera:${network}:${acct.account}`, skills: [] },
    { uid: 'margin' },
  )
  const parsed = parseHcs14Did(uaid)
  if (!uaid.startsWith('uaid:') || !parsed.id || !uaid.endsWith(`nativeId=hedera:${network}:${acct.account}`)) throw new Error(`unexpected UAID ${uaid}`)
  setEnv({ [network === 'testnet' ? 'AGENT_TESTNET_UAID' : 'AGENT_UAID']: uaid })
  console.log(`${network} ${acct.account} ${uaid}`)
}
main().catch((e) => {
  console.error(String(e?.message ?? e))
  process.exit(1)
})
