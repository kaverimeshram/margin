// One switch: HEDERA_NETWORK=mainnet|testnet (default testnet). Everything network specific hangs off these.
import { need } from './env'
import type { Network } from './types'

export const NETWORK: Network = process.env.HEDERA_NETWORK === 'mainnet' ? 'mainnet' : 'testnet'
const main = NETWORK === 'mainnet'
/** env var prefix of the Margin account: HEDERA_ (mainnet) or HEDERA_TESTNET_ */
export const PREFIX = main ? 'HEDERA_' : 'HEDERA_TESTNET_'
export const USDC = main ? '0.0.456858' : '0.0.429274'
export const X402_NETWORK = `hedera:${NETWORK}` as `${string}:${string}`
export const FACILITATOR = main ? 'https://api.blocky402.com' : 'https://api.testnet.blocky402.com'
export const UAID_ENV = main ? 'AGENT_UAID' : 'AGENT_TESTNET_UAID'
export const TOPIC_ENV = main ? 'LEDGER_TOPIC_ID' : 'LEDGER_TESTNET_TOPIC_ID'
export const DEFAULT_TOKEN = USDC
/** list price of one brief's inputs, before any history exists */
export const DEFAULT_BRIEF_COST_USD = main ? 0.009 : 0.0535
export const marginAccount = () => need(PREFIX + 'ACCOUNT_ID')
