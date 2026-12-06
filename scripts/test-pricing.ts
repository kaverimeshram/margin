import assert from 'node:assert/strict'
import { decide } from '../src/pricing'

const base = { avgCostUsd: 0.03, salesLastHour: 1, salesLast6h: 2, usdcBalanceUsd: 5 }
// floor branch: 3 x 0.03 = 0.09 < 0.10
assert.deepEqual(decide(base).priceUsd, 0.1)
assert.equal(decide(base).mode, 'sell')
// cost branch: 3 x 0.05 = 0.15
assert.equal(decide({ ...base, avgCostUsd: 0.05 }).priceUsd, 0.15)
// hot branch: 3+ sales in the last hour
assert.equal(decide({ ...base, salesLastHour: 3 }).priceUsd, 0.15)
// cold branch: no sales in 6h, 0.7 x 0.10 = 0.07, above cost x 1.2 = 0.036
assert.equal(decide({ ...base, salesLast6h: 0, salesLastHour: 0 }).priceUsd, 0.07)
// cold branch hits the cost floor: avg cost 0.08 -> 0.7 x 0.24 = 0.168 vs 0.096
assert.equal(decide({ ...base, avgCostUsd: 0.08, salesLast6h: 0, salesLastHour: 0 }).priceUsd, 0.168)
// cold floor binds when 0.7 x base < cost x 1.2: only possible when base is the 0.10 floor and cost > 0.0583
assert.equal(decide({ ...base, avgCostUsd: 0.06, salesLast6h: 0, salesLastHour: 0 }).priceUsd, 0.126)
// conserve: below two briefs of cost
assert.equal(decide({ ...base, usdcBalanceUsd: 0.05 }).mode, 'conserve')
// paused: below one brief of cost
assert.equal(decide({ ...base, usdcBalanceUsd: 0.02 }).mode, 'paused')
// boundary: exactly two briefs is still sell
assert.equal(decide({ ...base, usdcBalanceUsd: 0.06 }).mode, 'sell')
console.log('pricing: all branches pass')
