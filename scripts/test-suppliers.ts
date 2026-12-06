import assert from 'node:assert/strict'
import { SUPPLIERS } from '../src/suppliers'
import { verdicts, pack } from '../src/brief'
import { gunzipSync } from 'node:zlib'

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
// a cached brief entry fits one HCS message and keeps whole lines of text
const data = { token: '0.0.10840036', tokenRisk: { grade: 'A', score: 90, findings: ['No post-quantum successor key committed', 'One ED25519 key can mint or burn supply', 'One ED25519 key can freeze any holder'] }, poolStress: { mode: 'volatile', volatilityPerHour: 0.01, deviation: 0.00176, poolPrice: 0.0487208 }, price: { hbarUsd: 0.048735 }, news: { stance: 'neutral', confidence: 0.98, status: 'AGREED' }, divergence: { bps: -12, confidence: 0.9, pair: 'ETH/USD' }, oracles: { oracleGapBps: 14, chainlinkUsd: 0.0486, chainlinkAgeSec: 285, supraUsd: 0.0487, v1v2GapBps: 4240 }, anchor: { source: 'DefiLlama', url: 'https://defillama.com/protocol/saucerswap', saucerswapTvlUsd: 16125526 } }
const text = ['Token risk: BUY. grade A, no post-quantum successor key committed.', 'Pool stress: CAUTION. pool mode volatile, deviation 0.00176.', 'News: CAUTION. neutral at 0.98 confidence, HBAR $0.0487.', 'Oracles: BUY. Chainlink vs Supra gap 14 bps, Chainlink 285s old.', 'Overall: size positions small until the pool settles and review the token keys before holding.'].join('\n')
const z = pack({ text, data } as any)
const entry = JSON.stringify({ v: 1, ts: new Date().toISOString(), e: { k: 'brief', id: '426e0fb9', token: '0.0.10840036', z, costUsd: 0.052, sections: ['tokenRisk', 'poolStress', 'price', 'news', 'divergence', 'oracles'] } })
assert.ok(Buffer.byteLength(entry) < 1000, 'brief entry over 1000 bytes: ' + Buffer.byteLength(entry))
const back = JSON.parse(gunzipSync(Buffer.from(z, 'base64')).toString('utf8'))
assert.ok(back.text.split('\n').every((l: string) => text.split('\n').includes(l)), 'text was cut mid line')
assert.ok(back.text.split('\n').length >= 2)
console.log('suppliers: parsers and calls pass')
