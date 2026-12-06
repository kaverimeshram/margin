'use strict'
const HS = 'https://hashscan.io/testnet'
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const usd = (n, d = 4) => (n < 0 ? '-' : '') + '$' + Math.abs(Number(n) || 0).toFixed(d)
const signed = (n, d = 4) => (n < 0 ? '-' : '+') + '$' + Math.abs(Number(n) || 0).toFixed(d)
const safeUrl = (u) => (/^https:\/\/hashscan\.io\//.test(u || '') ? u : '')
const link = (u, t) => (safeUrl(u) ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(t) + '</a>' : esc(t))
const trunc = (s, a = 18, b = 8) => (s && s.length > a + b + 3 ? s.slice(0, a) + '...' + s.slice(-b) : s || '')
const clock = (ts) => (ts ? ts.slice(5, 16).replace('T', ' ') : '')

// group buys and sales by brief id, most recent brief (highest seq) first
function groupBriefs(rows) {
  const m = new Map()
  for (const r of rows) {
    const k = r.e.k
    if ((k !== 'buy' && k !== 'sale') || !r.e.brief) continue
    let g = m.get(r.e.brief)
    if (!g) m.set(r.e.brief, (g = { id: r.e.brief, buys: [], sales: [], seq: 0 }))
    g[k === 'buy' ? 'buys' : 'sales'].push(r)
    g.seq = Math.max(g.seq, r.seq)
  }
  return [...m.values()]
    .sort((a, b) => b.seq - a.seq)
    .map((g) => {
      const sale = g.sales.reduce((s, r) => s + r.e.usd, 0)
      const buy = g.buys.reduce((s, r) => s + r.e.usd, 0)
      return { ...g, saleUsd: sale, buyUsd: buy, net: sale - buy }
    })
}

// price decisions with the price in force before each one
function priceDecisions(rows, n = 5) {
  let prev = null
  const out = []
  for (const r of rows) {
    if (r.e.k !== 'decision') continue
    out.push({ r, before: r.e.action === 'price' ? prev : null })
    if (r.e.action === 'price' && typeof r.e.priceUsd === 'number') prev = r.e.priceUsd
  }
  return out.slice(-n).reverse()
}

function briefHtml(g) {
  const own = g.sales.some((r) => r.e.ours)
  let h = '<div class="bhead"><span class="mono">brief ' + esc(g.id) + '</span><span>' + esc(clock(g.sales[0]?.ts || g.buys[0]?.ts)) + '</span></div>'
  h += '<table><thead><tr><th>Line</th><th>Supplier or buyer</th><th>payTo</th><th class="n">USD</th><th>Tx</th></tr></thead><tbody>'
  for (const r of g.sales) {
    const e = r.e
    h += '<tr class="in' + (e.ours ? ' own' : '') + '"><td>sale</td><td class="mono">' + esc(trunc(e.buyer, 14, 6)) + (e.ours ? '<span class="tag-own">own account</span>' : '') + (e.cached ? '<span class="tag-own">cached</span>' : '') + '</td><td></td><td class="n">' + signed(e.usd) + '</td><td>' + link(e.hashscan || r.links?.tx || r.hashscan, 'hashscan') + '</td></tr>'
  }
  if (!g.sales.length) h += '<tr class="in"><td>sale</td><td colspan="4" class="empty">no sale on this brief yet</td></tr>'
  for (const r of g.buys) {
    const e = r.e
    h += '<tr class="out"><td>buy</td><td>' + esc(e.supplier) + '</td><td class="pay mono">' + link(HS + '/account/' + e.payTo, e.payTo) + '</td><td class="n">' + signed(-e.usd) + '</td><td>' + link(e.hashscan || r.links?.tx, 'hashscan') + '</td></tr>'
  }
  h += '<tr class="net"><td colspan="3">net' + (own ? ' (includes own-account sales)' : '') + '</td><td class="n ' + (g.net < 0 ? 'neg' : 'pos') + '">' + signed(g.net) + '</td><td></td></tr>'
  return h + '</tbody></table>'
}

function describe(r) {
  const e = r.e
  switch (e.k) {
    case 'sale': return { cls: 'sale', ty: 'sale', amt: signed(e.usd), d: 'brief ' + e.brief + ' to ' + trunc(e.buyer, 14, 6) + (e.ours ? ' (own account, not counted)' : ''), own: e.ours }
    case 'buy': return { cls: 'buy', ty: 'buy', amt: signed(-e.usd), d: e.supplier + ' paid to ' + e.payTo + ', brief ' + e.brief }
    case 'cost': return { cls: 'cost', ty: 'cost', amt: signed(-e.usd), d: e.cat + (e.note ? ': ' + e.note : '') }
    case 'decision': return { cls: 'other', ty: 'decision', amt: typeof e.priceUsd === 'number' ? usd(e.priceUsd, 2) : '', d: e.action + ': ' + e.reason }
    case 'capital': return { cls: 'other', ty: 'capital', amt: (e.usdc != null ? usd(e.usdc, 2) + ' USDC' : '') + (e.hbar != null ? e.hbar + ' HBAR' : ''), d: 'not revenue, from ' + e.source }
    case 'start': return { cls: 'other', ty: 'start', amt: '', d: e.note || 'agent online' }
    case 'brief': return { cls: 'other', ty: 'brief', amt: usd(e.costUsd), d: 'composed ' + e.id + ' for ' + e.token }
    default: return { cls: 'other', ty: e.k, amt: '', d: '' }
  }
}

function tickerHtml(rows) {
  return rows.slice().reverse().map((r) => {
    const x = describe(r)
    const sign = x.cls === 'sale' && !x.own ? 'in' : x.cls === 'sale' ? 'in own' : x.cls === 'buy' || x.cls === 'cost' ? 'out' : ''
    return '<tr class="' + x.cls + ' ' + sign + '"><td class="sq n">' + esc(r.seq) + '</td><td class="ty">' + esc(x.ty) + '</td><td class="ds">' + esc(x.d) + '</td><td class="n">' + esc(x.amt) + '</td><td class="ts">' + esc(clock(r.ts)) + '</td><td>' + link(r.hashscan, 'tx') + '</td></tr>'
  }).join('')
}

function decisionsHtml(list) {
  if (!list.length) return '<li class="empty">No decisions recorded yet.</li>'
  return list.map(({ r, before }) => {
    const e = r.e
    const chg = e.action === 'price' ? (before == null ? 'set ' : usd(before, 2) + ' to ') + usd(e.priceUsd, 2) : e.action
    return '<li><span class="chg">' + esc(chg) + '</span> ' + link(r.hashscan, 'seq ' + r.seq) + '<span class="why">' + esc(e.reason) + '</span></li>'
  }).join('')
}

if (typeof module !== 'undefined') module.exports = { esc, usd, signed, groupBriefs, priceDecisions, briefHtml, tickerHtml, decisionsHtml, describe }

if (typeof document !== 'undefined') {
  const $ = (id) => document.getElementById(id)
  const set = (id, t) => ($(id).textContent = t)
  const html = (id, h) => ($(id).innerHTML = h)
  let uaid = ''

  function renderLedger(j) {
    const rows = j.rows || []
    const s = j.summary || {}
    set('m-rev', usd(s.revenueUsd))
    set('m-rev-sub', (s.salesFromOthers || 0) + ' sales from other accounts')
    set('m-cost', usd(s.costUsd))
    set('m-cost-sub', (s.buys || 0) + ' supplier purchases plus fees')
    const mg = $('m-margin')
    set('m-margin', signed(s.marginUsd))
    mg.className = 'fig ' + ((s.marginUsd || 0) < 0 ? 'neg' : (s.marginUsd || 0) > 0 ? 'pos' : '')
    set('m-ours', usd(s.ourSalesUsd))
    set('m-cap', usd(s.capitalUsd, 2))

    const start = rows.find((r) => r.e.k === 'start')
    if (start) {
      uaid = start.e.uaid || ''
      set('uaid', uaid ? trunc(uaid, 28, 22) : 'not set')
      $('uaid').title = uaid
      $('copy-uaid').hidden = !uaid
      html('acct', link(HS + '/account/' + start.e.account, start.e.account))
    } else {
      set('uaid', 'awaiting start line')
      html('acct', 'awaiting start line')
    }
    html('topic', j.topic ? link(j.topicHashscan, j.topic) : 'none')

    const groups = groupBriefs(rows).slice(0, 3)
    html('briefs', groups.length ? groups.map(briefHtml).join('') : '<p class="empty">No briefs bought yet. The first sale lands here with each supplier line under it.</p>')
    html('ticker', rows.length ? tickerHtml(rows) : '<tr><td class="empty">Ledger is empty.</td></tr>')
    set('tick-n', rows.length + ' lines')
    html('decisions', decisionsHtml(priceDecisions(rows)))
  }

  function renderHealth(h) {
    set('p-price', usd(h.priceUsd, 2))
    const m = $('p-mode')
    set('p-mode', h.mode || 'unknown')
    m.className = 'mode ' + esc(h.mode || '')
    set('p-reason', h.reason || '')
    set('p-avg', usd(h.avgCostUsd))
    set('p-bal', usd(h.usdcBalanceUsd, 2))
    set('p-1h', String(h.salesLastHour ?? 0))
    set('p-6h', String(h.salesLast6h ?? 0))
  }

  async function tick() {
    const [l, h] = await Promise.allSettled([fetch('/api/ledger').then((r) => r.json()), fetch('/api/health').then((r) => r.json())])
    if (l.status === 'fulfilled') renderLedger(l.value)
    if (h.status === 'fulfilled') renderHealth(h.value)
    set('stamp', 'read ' + new Date().toISOString().slice(11, 19) + ' UTC' + (l.status === 'fulfilled' ? '' : ', ledger read retrying'))
  }

  $('copy-uaid').addEventListener('click', (ev) => {
    navigator.clipboard?.writeText(uaid).then(() => {
      ev.target.textContent = 'copied'
      setTimeout(() => (ev.target.textContent = 'copy'), 1500)
    })
  })
  tick()
  setInterval(tick, 6000)
}
