const $ = (s) => document.querySelector(s)
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const usdA = (v) => usd(v, Math.abs(v) > 0 && Math.abs(v) < 1 ? 4 : 2)
const usd = (v, d = 2) => (v === null || v === undefined || Number.isNaN(v) ? '·' : (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }))
const signed = (v, d = 4) => (v > 0 ? '+' : '') + usd(v, d)
const num = (v, d = 2) => Number(v).toLocaleString('en-US', { maximumFractionDigits: d })
const px = (v) => { const n = Number(v); return n >= 1000 ? n.toFixed(2) : n >= 1 ? n.toFixed(4) : n.toPrecision(4) }
const short = (s, a = 6, b = 4) => (s && s.length > a + b + 1 ? s.slice(0, a) + '…' + s.slice(-b) : s ?? '')
const utc = (iso) => new Date(iso).toISOString().slice(5, 19).replace('T', ' ')
const ago = (ms) => { const s = Math.max(0, (Date.now() - ms) / 1000); return s < 90 ? Math.round(s) + 's ago' : s < 5400 ? Math.round(s / 60) + 'm ago' : s < 172800 ? Math.round(s / 3600) + 'h ago' : Math.round(s / 86400) + 'd ago' }
const link = (href, text) => (href ? `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}</a>` : esc(text))
const get = async (u) => { const r = await fetch(u); const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status); return j }

const state = { net: null, book: '1', depth: null, ledger: null, agent: null, trades: null }

function setLive(ok, text) {
  const el = $('.live')
  el.classList.toggle('ok', ok)
  el.classList.toggle('err', !ok)
  $('#clock').textContent = text
}

// ---------- hero: spread before vs now ----------
function renderHero() {
  const b1 = state.depth?.books.find((b) => b.id === '1')
  if (!b1) return
  const before = state.ledger?.before?.depth?.['1']
  $('#nowSpread').textContent = b1.spreadPercent === null ? 'one-sided' : Number(b1.spreadPercent).toFixed(2) + '%'
  $('#nowSub').textContent = `bid ${b1.bestBid ?? '·'}  ask ${b1.bestAsk ?? '·'}  ·  ${utc(new Date(b1.ts).toISOString())} UTC`
  const hasBefore = before && before.spreadPct !== null
  $('#beforeCell').hidden = !hasBefore
  $('.arrow').hidden = !hasBefore
  if (hasBefore) {
    $('#beforeSpread').textContent = Number(before.spreadPct).toFixed(2) + '%'
    $('#beforeSub').innerHTML = `bid ${esc(before.bid ?? '·')}  ask ${esc(before.ask ?? '·')}  ·  ${link(state.ledger.before.hashscan, utc(state.ledger.before.ts) + ' UTC')}`
    const d = Number(before.spreadPct) - Number(b1.spreadPercent)
    $('#heroLine').textContent = d > 0
      ? `A taker crossing HBAR/USDC pays ${d.toFixed(2)} points less spread than before Specialist started quoting.`
      : `HBAR/USDC trades ${Number(b1.spreadPercent).toFixed(2)}% wide; Specialist's start snapshot sits on the ledger for comparison.`
  } else {
    $('#heroLine').textContent = `A taker crossing HBAR/USDC right now pays a ${b1.spreadPercent === null ? 'one-sided' : Number(b1.spreadPercent).toFixed(2) + '%'} spread.`
  }
  $('#heroMeta').innerHTML = `<span>maker fee ${b1.makerFeePips / 1e4}% · taker fee ${b1.takerFeePips / 1e4}%</span><span>tick ${esc(b1.tickStep)} · min order ${usd(b1.minNotional, 0)}</span>`
  renderGap(b1, hasBefore ? before : null)
}

function renderGap(b1, before) {
  const pts = [b1.bestBid, b1.bestAsk, before?.bid, before?.ask].filter((v) => v !== null && v !== undefined).map(Number)
  if (pts.length < 2) { $('#gapbar').innerHTML = ''; return }
  const lo = Math.min(...pts), hi = Math.max(...pts), pad = (hi - lo) * 0.12 || lo * 0.05
  const x = (v) => (((Number(v) - (lo - pad)) / (hi - lo + 2 * pad)) * 100).toFixed(2) + '%'
  const span = (cls, bid, ask) => bid !== null && ask !== null && bid !== undefined && ask !== undefined
    ? `<div class="span ${cls}" style="left:${x(bid)};width:calc(${x(ask)} - ${x(bid)})"></div>` : ''
  const tick = (pos, cls, v, label) => (v === null || v === undefined ? '' : `<span class="tick ${cls} ${pos}" style="left:${x(v)}">${label} ${esc(v)}</span>`)
  $('#gapbar').innerHTML = '<div class="axis"></div>' +
    (before ? span('before', before.bid, before.ask) + tick('top', 'b', before.bid, 'before bid') + tick('top', 'a', before.ask, 'before ask') : '') +
    span('now', b1.bestBid, b1.bestAsk) + tick('bot', 'b', b1.bestBid, 'bid') + tick('bot', 'a', b1.bestAsk, 'ask')
}

// ---------- book: tabs, depth chart, ladder ----------
function renderTabs() {
  $('#bookTabs').innerHTML = state.depth.books.map((b) =>
    `<button class="tab" role="tab" data-book="${esc(b.id)}" aria-selected="${b.id === state.book}">${esc(b.base)}<small>${b.spreadPercent === null ? '1-side' : Number(b.spreadPercent).toFixed(1) + '%'}</small></button>`).join('')
}

function cumulative(levels, price) {
  let c = 0
  return levels.map(([p, s]) => { c += Number(p) * Number(s); return { p: Number(p), s: Number(s), c, raw: p } })
}

function renderChart(b) {
  const svg = $('#depthChart')
  const W = svg.clientWidth || 700, H = svg.clientHeight || 340, padB = 22, padT = 18
  const bids = cumulative(b.bids), asks = cumulative(b.asks)
  const before = state.ledger?.before?.depth?.[b.id]
  let lo, hi
  if (bids.length && asks.length) { const g = asks[0].p - bids[0].p; lo = bids[0].p - Math.max(g, bids[0].p * 0.08); hi = asks[0].p + Math.max(g, asks[0].p * 0.08) }
  else { const c = (bids[0] || asks[0])?.p || b.refPrice; lo = c * 0.85; hi = c * 1.15 }
  const inB = bids.filter((l) => l.p >= lo), inA = asks.filter((l) => l.p <= hi)
  const maxC = Math.max(1, ...inB.map((l) => l.c), ...inA.map((l) => l.c))
  const X = (p) => ((p - lo) / (hi - lo)) * W
  const Y = (c) => H - padB - (c / maxC) * (H - padB - padT)
  const step = (lv, dir) => {
    if (!lv.length) return ''
    let d = `M${X(lv[0].p)},${Y(0)}`
    let prevC = 0
    for (const l of lv) { d += ` L${X(l.p)},${Y(prevC)} L${X(l.p)},${Y(l.c)}`; prevC = l.c }
    d += ` L${dir < 0 ? 0 : W},${Y(prevC)} L${dir < 0 ? 0 : W},${Y(0)} Z`
    return d
  }
  const grid = [0.25, 0.5, 0.75, 1].map((f) => `<line x1="0" x2="${W}" y1="${Y(maxC * f)}" y2="${Y(maxC * f)}" stroke="#1f2522"/><text x="4" y="${Y(maxC * f) - 4}">${usd(maxC * f, 0)}</text>`).join('')
  const xt = [0, 0.25, 0.5, 0.75, 1].map((f) => { const p = lo + (hi - lo) * f; return `<text x="${Math.min(W - 40, Math.max(2, X(p) - 18))}" y="${H - 6}">${px(p)}</text>` }).join('')
  let gap = ''
  if (bids.length && asks.length) {
    const x1 = X(bids[0].p), x2 = X(asks[0].p)
    gap = `<rect x="${x1}" y="${padT}" width="${Math.max(1, x2 - x1)}" height="${H - padB - padT}" fill="rgba(233,180,76,0.07)"/>
      <text x="${(x1 + x2) / 2}" y="${padT + 14}" text-anchor="middle" style="fill:#e9b44c;font-size:12px">spread ${Number(b.spreadPercent).toFixed(2)}%</text>`
  }
  let bl = ''
  if (before) for (const [v, lab] of [[before.bid, 'before bid'], [before.ask, 'before ask']]) {
    if (v === null || Number(v) < lo || Number(v) > hi) continue
    bl += `<line x1="${X(Number(v))}" x2="${X(Number(v))}" y1="${padT}" y2="${H - padB}" stroke="#7f8781" stroke-dasharray="3 4"/><text x="${X(Number(v)) + 4}" y="${padT + 30}">${lab}</text>`
  }
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`)
  svg.innerHTML = grid + gap +
    `<path d="${step(inB, -1)}" fill="rgba(63,207,142,0.16)" stroke="#3fcf8e" stroke-width="1.5"/>` +
    `<path d="${step(inA, 1)}" fill="rgba(239,95,91,0.16)" stroke="#ef5f5b" stroke-width="1.5"/>` + bl + xt
}

function renderLadder(b) {
  const n = 9
  const asks = cumulative(b.asks).slice(0, n).reverse(), bids = cumulative(b.bids).slice(0, n)
  const max = Math.max(1, ...asks.map((l) => l.c), ...bids.map((l) => l.c))
  const row = (l, cls) => `<div class="lrow ${cls}"><i class="fill" style="width:${((l.c / max) * 100).toFixed(1)}%"></i><span>${esc(l.raw)}</span><span>${num(l.s, 4)}</span><span>${usd(l.c, 0)}</span></div>`
  const mid = b.mid === null ? `<span>${b.bestBid === null && b.bestAsk === null ? 'empty book' : 'one side quoted'}</span><span></span>` : `<span>${px(b.mid)}</span><span>${Number(b.spreadPercent).toFixed(2)}%</span>`
  $('#ladder').innerHTML = `<div class="lrow headrow"><span>price ${esc(b.quote)}</span><span>size ${esc(b.base)}</span><span>total</span></div>` +
    asks.map((l) => row(l, 'ask')).join('') + `<div class="lmid">${mid}</div>` + bids.map((l) => row(l, 'bid')).join('')
}

function renderBook() {
  if (!state.depth) return
  renderTabs()
  const b = state.depth.books.find((x) => x.id === state.book) || state.depth.books[0]
  renderChart(b)
  renderLadder(b)
}

// ---------- ledger panels ----------
const pairOf = (id) => state.depth?.books.find((b) => b.id === id)?.pair ?? 'book ' + id

function renderLedger() {
  const L = state.ledger
  if (!L) return
  const s = L.summary, rows = L.rows
  const btn = $('#topicBtn')
  if (L.topic) { btn.href = L.topicHashscan; btn.removeAttribute('aria-disabled'); btn.textContent = `Ledger ${L.topic} on HashScan` }
  else { btn.href = '#'; btn.setAttribute('aria-disabled', 'true'); btn.textContent = 'Ledger topic opens with the first entry' }
  $('#footTopic').innerHTML = L.topic ? `HCS topic ${link(L.topicHashscan, L.topic)} · ${rows.length} entries · ${esc(L.network)}` : ''

  const net = s.netSpreadUsd
  $('#pnlNet').className = 'chip ' + (net > 0 ? 'ok' : net < 0 ? 'bad' : '')
  $('#pnlNet').textContent = net > 0 ? 'net positive' : net < 0 ? 'net negative' : ''
  const pnl = s.pnlMarkUsd
  const a = state.agent?.account, ref = state.depth?.books.find((b) => b.id === '1')?.refPrice
  const liveEq = !s.lastMark && a?.onChain && ref ? a.usdc + a.hbar * ref : null
  const eq = s.lastMark
    ? [usd(s.lastMark.equityUsd), `${num(s.lastMark.usdc)} USDC + ${num(s.lastMark.hbar)} HBAR${pnl !== null ? ' · ' + signed(pnl, 2) + ' since start' : ''}`]
    : liveEq !== null ? [usd(liveEq), `${num(a.usdc, 4)} USDC + ${num(a.hbar, 2)} HBAR at ${px(ref)}`] : ['$0.00', 'balances load from the mirror node']
  $('#tiles').innerHTML = [
    ['Revenue from other accounts', usdA(s.revenueFromOthersUsd), `${s.fillsFromOthers} of ${s.fills} fills from takers we do not control`, s.revenueFromOthersUsd > 0 ? 'pos' : ''],
    ['Costs paid', usdA(s.costUsd), `${Object.keys(s.costByCat).length} categories, all on the ledger`, s.costUsd > 0 ? 'neg' : ''],
    ['Net spread income', (net > 0 ? '+' : '') + usdA(net), 'revenue from others minus every cost', net > 0 ? 'pos' : net < 0 ? 'neg' : ''],
    ['Equity mark', eq[0], eq[1], pnl > 0 ? 'pos' : pnl < 0 ? 'neg' : ''],
  ].map(([k, v, sub, cls]) => `<div class="tile"><span class="k">${k}</span><span class="v ${cls}">${v}</span><span class="s">${esc(sub)}</span></div>`).join('')
  const cats = Object.entries(s.costByCat).sort((a, b) => b[1] - a[1])
  const cmax = Math.max(1e-9, ...cats.map((c) => c[1]))
  $('#costs').innerHTML = cats.map(([c, v]) => `<div class="cost"><span>${esc(c)}</span><span class="barw"><i style="width:${((v / cmax) * 100).toFixed(1)}%"></i></span><span>${usd(v, 4)}</span></div>`).join('')

  const dec = rows.filter((r) => r.e.k === 'decision').reverse().slice(0, 40)
  $('#decisions').innerHTML = dec.length ? dec.map((r) => `<li><span class="chip ${esc(r.e.action)}">${esc(r.e.action)}</span><span class="why">${esc(pairOf(r.e.book))}: ${esc(r.e.reason)}${r.e.halfBps ? ` · half spread ${num(r.e.halfBps, 1)} bps` : ''}</span><span class="when">${link(r.hashscan, utc(r.ts) + ' UTC · seq ' + r.seq)}</span></li>`).join('')
    : '<li class="empty">The agent writes each widen, pause, stop and resume here with its reason the moment it acts.</li>'

  const fills = rows.filter((r) => r.e.k === 'fill').reverse()
  $('#fills').innerHTML = `<thead><tr><th>Time UTC</th><th>Book</th><th>Our side</th><th class="r">Price</th><th class="r">Size</th><th class="r">Notional</th><th class="r">Fair</th><th class="r">Revenue</th><th>Taker</th><th>Settlement</th></tr></thead><tbody>` +
    (fills.length ? fills.map((r) => { const e = r.e; return `<tr><td class="m">${link(r.hashscan, utc(r.ts))}</td><td>${esc(pairOf(e.book))}</td><td><span class="chip ${e.side}">${e.side === 'bid' ? 'bought' : 'sold'}</span></td><td class="r">${px(e.price)}</td><td class="r">${num(e.base, 4)}</td><td class="r">${usd(e.quote)}</td><td class="r">${px(e.fair)}</td><td class="r ${e.revenueUsd >= 0 ? 'pos' : 'neg'}">${signed(e.revenueUsd)}</td><td class="m">${e.taker ? link(r.links.taker, e.taker) : '·'} ${e.ours ? '<span class="chip ours">ours</span>' : '<span class="chip ok">external</span>'}</td><td class="m">${link(r.links.tx, short(e.tx, 8, 6))}</td></tr>` }).join('')
      : '<tr><td class="empty" colspan="10">Each maker fill lands here within seconds of settlement, with the taker account and its HashScan record.</td></tr>') + '</tbody>'

  const rec = rows.filter((r) => r.e.k === 'cost' && r.e.cat === 'x402').reverse()
  $('#receipts').innerHTML = `<thead><tr><th>Time UTC</th><th>Input bought</th><th class="r">Paid</th><th>Payment</th></tr></thead><tbody>` +
    (rec.length ? rec.map((r) => `<tr><td class="m">${link(r.hashscan, utc(r.ts))}</td><td>${esc(r.e.note ?? 'x402 input')}</td><td class="r neg">${usd(r.e.usd, 4)}</td><td class="m">${r.e.tx ? link(r.links.tx, short(r.e.tx, 10, 6)) : '·'}</td></tr>`).join('')
      : '<tr><td class="empty" colspan="4">Paid inputs (reference price, regime call) appear here with the payment transaction.</td></tr>') + '</tbody>'
}

function renderAgent() {
  const A = state.agent
  if (!A) return
  $('#agentNet').className = 'chip ' + (A.network === 'mainnet' ? 'ok' : 'warn')
  $('#agentNet').textContent = A.network
  const a = A.account
  const rows = [
    ['Account', a?.id ? link(a.hashscan, a.id) : a?.evm ? esc(short(a.evm, 8, 6)) : '·'],
    ['HBAR', a?.onChain ? num(a.hbar, 4) : '·'],
    ['USDC', a?.onChain ? num(a.usdc, 4) : '·'],
    ['Ledger topic', A.topic ? link(A.topicHashscan, A.topic) : '·'],
    ['Identity (HCS-14)', A.uaid ? `<span title="${esc(A.uaid)}">${esc(short(A.uaid, 14, 8))}</span>` : '·'],
    ['Ledger entries', state.ledger ? String(state.ledger.rows.length) : '·'],
  ]
  $('#agent').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')
}

function renderTape() {
  const T = state.trades
  if (!T) return
  $('#tapeHint').textContent = `book 1 public trades · ${T.total} total`
  $('#tape').innerHTML = '<thead><tr><th>When</th><th>Taker</th><th class="r">Price</th><th class="r">Size HBAR</th><th class="r">Notional</th><th>Tx</th></tr></thead><tbody>' +
    T.trades.slice(0, 12).map((t) => `<tr><td class="m" title="${new Date(t.timestamp).toISOString()}">${ago(t.timestamp)}</td><td><span class="chip ${t.direction === 'buy' ? 'bid' : 'ask'}">${esc(t.direction)}</span></td><td class="r">${esc(t.price)}</td><td class="r">${num(t.amountBase, 1)}</td><td class="r">${usd(Number(t.price) * Number(t.amountBase))}</td><td class="m">${link(t.hashscan, short(t.transactionHash, 8, 6))}</td></tr>`).join('') + '</tbody>'
}

// ---------- loops ----------
async function pollDepth() {
  try {
    state.depth = await get('/api/depth')
    renderHero(); renderBook(); renderLedger()
    setLive(true, 'live · ' + new Date(state.depth.ts).toISOString().slice(11, 19) + ' UTC')
  } catch (e) { setLive(false, 'order book read failed, retrying') }
}
async function pollLedger() {
  const net = state.net
  try {
    const [l, a] = await Promise.all([get('/api/ledger?network=' + net), get('/api/agent?network=' + net)])
    if (net !== state.net) return
    state.ledger = l; state.agent = a
    renderAgent(); renderLedger(); renderHero(); renderBook()
  } catch (e) { setLive(false, 'ledger read failed, retrying') }
}
async function pollTrades() {
  try { state.trades = await get('/api/trades?book=1'); renderTape() } catch {}
}

function setNet(n) {
  state.net = n
  document.querySelectorAll('.seg-btn').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.net === n)))
  const u = new URL(location.href); u.searchParams.set('network', n); history.replaceState(null, '', u)
  pollLedger()
}

document.querySelector('.seg').addEventListener('click', (ev) => { const b = ev.target.closest('.seg-btn'); if (b && b.dataset.net !== state.net) setNet(b.dataset.net) })
$('#bookTabs').addEventListener('click', (ev) => { const t = ev.target.closest('.tab'); if (t) { state.book = t.dataset.book; renderBook() } })
addEventListener('resize', () => renderBook())

async function boot() {
  const q = new URL(location.href).searchParams.get('network')
  let n = q === 'mainnet' || q === 'testnet' ? q : null
  if (!n) { try { n = (await get('/api/ledger?network=mainnet')).topic ? 'mainnet' : 'testnet' } catch { n = 'testnet' } }
  setNet(n)
  pollDepth(); pollTrades()
  setInterval(pollDepth, 5000)
  setInterval(pollLedger, 15000)
  setInterval(pollTrades, 30000)
}
boot()
