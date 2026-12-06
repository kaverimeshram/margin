// The BUY / CAUTION / AVOID call per brief item, computed from the supplier data.
export type Call = 'BUY' | 'CAUTION' | 'AVOID'
export interface Verdict {
  item: string
  call: Call
  why: string
}

export function verdicts(data: Record<string, any>): Verdict[] {
  const v: Verdict[] = []
  const tr = data.tokenRisk
  if (tr) v.push({ item: 'Token risk', call: /^[AB]/.test(tr.grade) ? 'BUY' : /^C/.test(tr.grade) ? 'CAUTION' : 'AVOID', why: `grade ${tr.grade}${tr.findings?.[0] ? ': ' + tr.findings[0] : ''}` })
  const ps = data.poolStress
  if (ps) v.push({ item: 'Pool stress', call: ps.mode === 'calm' ? 'BUY' : ps.mode === 'pause' ? 'AVOID' : 'CAUTION', why: `pool mode ${ps.mode}${ps.deviation != null ? ', deviation ' + Number(ps.deviation).toFixed(5) : ''}` })
  const n = data.news
  if (n) v.push({ item: 'News', call: /bull|pos/.test(n.stance) ? 'BUY' : /bear|neg/.test(n.stance) ? 'AVOID' : 'CAUTION', why: `${n.stance} at ${Number(n.confidence).toFixed(2)} confidence${data.price ? ', HBAR $' + Number(data.price.hbarUsd).toFixed(4) : ''}` })
  const dv = data.divergence
  if (dv) v.push({ item: 'Cross-venue divergence', call: Math.abs(dv.bps) < 25 ? 'BUY' : Math.abs(dv.bps) < 100 ? 'CAUTION' : 'AVOID', why: `${dv.bps} bps on ${dv.pair}` })
  const oc = data.oracles
  if (oc) v.push({ item: 'Oracles', call: Math.abs(oc.oracleGapBps) < 25 && oc.chainlinkAgeSec < 10800 ? 'BUY' : Math.abs(oc.oracleGapBps) < 100 ? 'CAUTION' : 'AVOID', why: `Chainlink vs Supra gap ${oc.oracleGapBps} bps, Chainlink ${oc.chainlinkAgeSec}s old` })
  return v
}
