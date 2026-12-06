// Adaptive price of one brief. Pure: inputs come from the HCS ledger and the mirror node.
export const FLOOR_USD = 0.1
export const COST_MULT = 3
export const HOT_MULT = 1.5
export const COLD_MULT = 0.7
export const COST_FLOOR_MULT = 1.2

export interface PriceIn {
  /** trailing average cost of composing one brief, USD */
  avgCostUsd: number
  salesLastHour: number
  salesLast6h: number
  usdcBalanceUsd: number
}
export interface PriceOut {
  mode: 'sell' | 'conserve' | 'paused'
  priceUsd: number
  reason: string
}

const round = (n: number) => Math.round(n * 10000) / 10000

export function decide(i: PriceIn): PriceOut {
  const base = Math.max(FLOOR_USD, COST_MULT * i.avgCostUsd)
  let price = base
  let reason = `max($${FLOOR_USD}, ${COST_MULT}x avg cost $${round(i.avgCostUsd)})`
  if (i.salesLastHour >= 3) {
    price = base * HOT_MULT
    reason = `${i.salesLastHour} sales in the last hour: ${HOT_MULT}x`
  } else if (i.salesLast6h === 0) {
    price = Math.max(base * COLD_MULT, i.avgCostUsd * COST_FLOOR_MULT)
    reason = `0 sales in 6h: ${COLD_MULT}x, floor cost x${COST_FLOOR_MULT}`
  }
  price = round(price)
  if (i.usdcBalanceUsd < i.avgCostUsd) return { mode: 'paused', priceUsd: price, reason: `USDC $${round(i.usdcBalanceUsd)} is below one brief of cost $${round(i.avgCostUsd)}` }
  if (i.usdcBalanceUsd < 2 * i.avgCostUsd) return { mode: 'conserve', priceUsd: price, reason: `USDC $${round(i.usdcBalanceUsd)} is below two briefs of cost: cached briefs only` }
  return { mode: 'sell', priceUsd: price, reason }
}
