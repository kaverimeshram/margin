import assert from 'node:assert/strict'
import { summarize } from '../src/ledger'
import type { Entry } from '../src/types'

const sale = (usd: number, ours: boolean): Entry => ({ k: 'sale', buyer: '0.0.1', usd, asset: '0.0.429274', amount: String(usd * 1e6), tx: 't', hashscan: 'h', ours, token: '0.0.2', brief: 'b', cached: false })
const rows = (es: Entry[]) => es.map((e) => ({ e }))

// revenue counts only sales from accounts that are not ours
const s = summarize(rows([sale(0.1, true), sale(0.15, false), { k: 'buy', supplier: 'x', payTo: '0.0.3', usd: 0.03, asset: 'a', tx: 't', hashscan: 'h', brief: 'b' }, { k: 'cost', cat: 'hcs', usd: 0.001 }]))
assert.equal(s.revenueUsd, 0.15)
assert.equal(s.ourSalesUsd, 0.1)
assert.equal(s.salesFromOthers, 1)
assert.ok(Math.abs(s.costUsd - 0.031) < 1e-9)
assert.ok(Math.abs(s.marginUsd - 0.119) < 1e-9)
// capital is never revenue
assert.equal(summarize(rows([{ k: 'capital', source: '0.0.9', usdc: 12, tx: 't', note: 'n' }])).revenueUsd, 0)
// own sales alone leave revenue at zero
assert.equal(summarize(rows([sale(0.1, true)])).revenueUsd, 0)
console.log('ledger: revenue excludes our accounts')
