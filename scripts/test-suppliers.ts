import assert from 'node:assert/strict'
import { SUPPLIERS } from '../src/suppliers'
import { verdicts } from '../src/brief'

const by = (id: string) => SUPPLIERS.find((s) => s.id === id)!

// divergence parser reads the live copay shape and rejects a body with no bps
assert.equal(by('copay-divergence').parse({ signals: [{ pair: 'BTC/USD', divergenceBps: 4 }, { pair: 'ETH/USD', divergenceBps: 9 }] }).bps, 9)
assert.throws(() => by('copay-divergence').parse({ signals: [] }))
// pool stress needs a mode
assert.equal(by('pqm').parse({ mode: 'calm', deviation: 0.0003 }).mode, 'calm')
assert.throws(() => by('pqm').parse({ nope: 1 }))
// token risk needs a letter grade
assert.equal(by('bunker').parse({ grade: 'F', score: 0, findings: [{ title: 'One key can mint' }] }).findings[0], 'One key can mint')
assert.throws(() => by('bunker').parse({ grade: 'banana' }))
// oracle section needs an oracle gap
assert.equal(by('sealcell').parse({ facts: { oracleGap: { bps: 14 }, chainlinkHbarUsd: { usd: '0.0486', ageSeconds: 31 }, supraHbarUsd: { usd: '0.0487' }, v1VsV2: { gapBps: 10 } } }).oracleGapBps, 14)
assert.throws(() => by('sealcell').parse({ facts: {} }))
// every section maps to a call, and the call changes with the data
const bad = verdicts({ tokenRisk: { grade: 'F', findings: [] }, poolStress: { mode: 'pause' }, divergence: { bps: 400, pair: 'ETH/USD' } })
assert.deepEqual(bad.map((v) => v.call), ['AVOID', 'AVOID', 'AVOID'])
const good = verdicts({ tokenRisk: { grade: 'A', findings: [] }, poolStress: { mode: 'calm' }, divergence: { bps: 3, pair: 'ETH/USD' } })
assert.deepEqual(good.map((v) => v.call), ['BUY', 'BUY', 'BUY'])
assert.equal(verdicts({ oracles: { oracleGapBps: 14, chainlinkAgeSec: 31 } })[0].call, 'BUY')
assert.equal(verdicts({ oracles: { oracleGapBps: 400, chainlinkAgeSec: 31 } })[0].call, 'AVOID')
console.log('suppliers: parsers and calls pass')
