// Spike: signed offer + receipt (x402 offer-receipt extension) for a Margin sale, JWS EdDSA.
// Run from repo root: npx tsx gtm/margin/spikes/offer-receipt/spike.mts
import { generateKeyPairSync, sign } from 'node:crypto'
import {
  createOfferJWS,
  createReceiptJWS,
  verifyOfferSignatureJWS,
  verifyReceiptSignatureJWS,
  type JWSSigner,
} from '@x402/extensions/offer-receipt'

const { publicKey, privateKey } = generateKeyPairSync('ed25519')
const jwk = publicKey.export({ format: 'jwk' }) as any
const signer: JWSSigner = {
  kid: 'did:web:margin-x402.vercel.app#key-1',
  format: 'jws',
  algorithm: 'EdDSA',
  sign: async (payload) => sign(null, Buffer.from(payload), privateKey).toString('base64url'),
}

const url = 'https://margin-x402.vercel.app/api/brief?token=0.0.429274'
const offer = await createOfferJWS(
  url,
  { acceptIndex: 0, scheme: 'exact', network: 'hedera:testnet', asset: '0.0.429274', payTo: '0.0.11759570', amount: '30000' },
  signer,
)
const receipt = await createReceiptJWS(
  { resourceUrl: url, payer: '0.0.8000001', network: 'hedera:testnet', transaction: '0.0.11759570@1796000000.000000001' },
  signer,
)
const op = await verifyOfferSignatureJWS(offer, jwk as any)
const rp = await verifyReceiptSignatureJWS(receipt, jwk as any)
if (op.payTo !== '0.0.11759570') throw new Error('offer payTo mismatch')
if (rp.payer !== '0.0.8000001') throw new Error('receipt payer mismatch')
console.log('PASS offer + receipt verify; receipt payer', rp.payer, 'tx', rp.transaction)

// must-fail: a receipt whose payload was edited after signing has to be rejected
const [h, p, s] = receipt.signature.split('.')
const forged = JSON.parse(Buffer.from(p, 'base64url').toString())
forged.payer = '0.0.9999999'
const bad = { ...receipt, signature: [h, Buffer.from(JSON.stringify(forged)).toString('base64url'), s].join('.') }
let rejected = false
try {
  await verifyReceiptSignatureJWS(bad as any, jwk as any)
} catch {
  rejected = true
}
if (!rejected) throw new Error('forged receipt accepted')
console.log('PASS forged receipt rejected')
