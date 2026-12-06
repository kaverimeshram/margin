(function () {
  'use strict'
  var $ = function (s, r) { return (r || document).querySelector(s) }
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) }

  var SELLERS = {
    bunker: { name: 'bunker', order: 0, what: 'Token risk grade, key powers, findings' },
    pqm: { name: 'pqm', order: 1, what: 'Pool mode, volatility, deviation from reference' },
    'vouch-price': { name: 'usevouch', order: 2, what: 'HBAR price' },
    'vouch-signal': { name: 'usevouch', order: 2, what: 'News stance' },
    'copay-divergence': { name: 'copay', order: 3, what: 'SaucerSwap against Uniswap, in basis points' },
    'writer:rhizo': { name: 'rhizo', order: 4, what: 'Paid inference that writes the brief' }
  }
  var EVIDENCE = {
    'Token risk': ['bunker'],
    'Pool stress': ['pqm'],
    News: ['vouch-signal', 'vouch-price'],
    'Cross-venue divergence': ['copay-divergence']
  }
  var USDC = { testnet: '0.0.429274', mainnet: '0.0.456858' }
  var LEDGER_CAP = 12
  var STALE_MS = 60000

  var state = {
    ledger: null, health: null, readAt: 0, error: null,
    pick: null, userPicked: false, filter: 'money', showAll: false,
    briefSig: '', lastBriefId: '', seenSeq: 0, firstPaint: true, tokens: {}, hot: null
  }

  /* ---------- format ---------- */
  var MINUS = '−'
  function usd(v, d) {
    if (v === null || v === undefined || isNaN(v)) return '·'
    var n = Math.abs(v)
    var dp = d !== undefined ? d : n > 0 && n < 1 ? 4 : 2
    var s = '$' + n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp })
    return v < -1e-12 ? MINUS + s : s
  }
  function clock(iso) { return iso ? iso.slice(11, 19) : '·' }
  function stamp(iso) { return iso ? iso.slice(5, 10) + ' ' + iso.slice(11, 19) : '·' }
  function ago(iso) {
    var s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
    if (s < 5) return 'just now'
    if (s < 60) return s + 's ago'
    if (s < 3600) return Math.floor(s / 60) + 'm ago'
    if (s < 86400) return Math.floor(s / 3600) + 'h ago'
    return Math.floor(s / 86400) + 'd ago'
  }
  function shortTx(tx) {
    if (!tx) return ''
    var p = String(tx).split('@')
    return p.length === 2 ? p[0] + '@' + p[1].split('.')[0] : tx
  }
  function shortId(s, a, b) { return s && s.length > a + b + 1 ? s.slice(0, a) + '…' + s.slice(-b) : s || '' }
  function el(tag, cls, text) {
    var e = document.createElement(tag)
    if (cls) e.className = cls
    if (text !== undefined) e.textContent = text
    return e
  }
  function svgUse(id, cls) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    s.setAttribute('class', cls || 'ic')
    s.setAttribute('aria-hidden', 'true')
    var u = document.createElementNS('http://www.w3.org/2000/svg', 'use')
    u.setAttribute('href', '#' + id)
    s.appendChild(u)
    return s
  }
  function field(name, text) { $$('[data-field="' + name + '"]').forEach(function (n) { n.textContent = text }) }
  function safeLink(u) { return typeof u === 'string' && /^https:\/\/hashscan\.io\//.test(u) ? u : null }
  function net() { return (state.ledger && state.ledger.network) || 'testnet' }
  function hs(kind, id) { return 'https://hashscan.io/' + net() + '/' + kind + '/' + id }
  function rowLink(r) { return safeLink(r.links && r.links.tx) || safeLink(r.e.hashscan) }
  function outLink(href, label, cls) {
    var a = el('a', cls || 'link-out', label)
    a.href = href
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    a.appendChild(svgUse('i-out'))
    return a
  }
  function copyBtn(text, label) {
    var b = el('button', 'icon-btn')
    b.type = 'button'
    b.setAttribute('aria-label', label)
    b.setAttribute('data-copy', text)
    b.appendChild(svgUse('i-copy'))
    return b
  }

  /* ---------- data ---------- */
  function get(url) {
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok) throw new Error(j.error || r.status)
        return j
      })
    })
  }
  function apiBase() {
    var n = new URLSearchParams(location.search).get('network')
    return n === 'mainnet' || n === 'testnet' ? '?network=' + n : ''
  }

  function derive() {
    var L = state.ledger
    var rows = L.rows
    var byBrief = {}
    rows.forEach(function (r) {
      var id = r.e.brief || (r.e.k === 'cost' ? r.e.note : null)
      if (!id || r.e.k === 'brief') return
      ;(byBrief[id] = byBrief[id] || []).push(r)
    })
    var briefs = rows.filter(function (r) { return r.e.k === 'brief' }).map(function (b) {
      var mine = byBrief[b.e.id] || []
      var buys = mine.filter(function (r) { return r.e.k === 'buy' })
      var extra = mine.filter(function (r) { return r.e.k === 'cost' })
      var sales = mine.filter(function (r) { return r.e.k === 'sale' })
      var cost = buys.concat(extra).reduce(function (s, r) { return s + r.e.usd }, 0)
      var rev = sales.reduce(function (s, r) { return s + r.e.usd }, 0)
      return { id: b.e.id, token: b.e.token, row: b, ts: b.ts, buys: buys, extra: extra, sales: sales, cost: cost, rev: rev, margin: rev - cost, decoded: b.decoded || null }
    })
    return { briefs: briefs }
  }

  function chosen(D) {
    if (!D.briefs.length) return null
    if (state.userPicked) {
      var f = D.briefs.filter(function (b) { return b.id === state.pick })[0]
      if (f) return f
    }
    var sold = D.briefs.filter(function (b) { return b.sales.length })
    return (sold.length ? sold : D.briefs).slice(-1)[0]
  }

  function loadToken(id) {
    if (!id || state.tokens[id] !== undefined) return
    state.tokens[id] = null
    var base = net() === 'mainnet' ? 'https://mainnet.mirrornode.hedera.com' : 'https://testnet.mirrornode.hedera.com'
    fetch(base + '/api/v1/tokens/' + id, { headers: { accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null })
      .then(function (j) {
        if (j && j.symbol) {
          state.tokens[id] = { symbol: j.symbol, name: j.name }
          if (state.ledger) renderAll()
        }
      })
      .catch(function () {})
  }
  function tokenLabel(id) { var t = state.tokens[id]; return t ? t.symbol : id }

  /* ---------- identity + money ---------- */
  function setCopy(name, value) { $$('[data-copy-field="' + name + '"]').forEach(function (b) { b.setAttribute('data-copy', value || ''); b.disabled = !value }) }

  function renderIdentity() {
    var L = state.ledger
    var b = L.before
    field('network', net())
    field('topic', L.topic || 'none yet')
    setCopy('topic', L.topic)
    if (L.topic) $('#topic-link').href = safeLink(L.topicHashscan) || hs('topic', L.topic)
    var acct = b && b.account
    field('account', acct || 'none yet')
    setCopy('account', acct)
    if (acct) $('#account-link').href = hs('account', acct)
    var uaid = b && b.uaid
    field('uaid', uaid ? shortId(uaid, 12, 12) : 'none yet')
    setCopy('uaid', uaid)
  }

  function setFig(name, value, opts) {
    $$('[data-field="' + name + '"]').forEach(function (n) {
      n.textContent = usd(value)
      n.classList.toggle('is-zero', Math.abs(value) < 1e-12)
      n.classList.toggle('is-neg', value < -1e-12 && !!(opts && opts.neg))
    })
  }

  function renderMoney() {
    var s = state.ledger.summary
    setFig('revenueUsd', s.revenueUsd)
    field('salesFromOthers', String(s.salesFromOthers))
    field('ownSalesUsd', usd(s.ourSalesUsd))
    setFig('costUsd', s.costUsd)
    field('buys', String(s.buys))
    setFig('capitalUsd', s.capitalUsd)
    var H = state.health
    var pb = $('[data-field="perBrief"]')
    var sub = $('#per-brief-sub')
    if (H && isFinite(H.priceUsd) && isFinite(H.avgCostUsd)) {
      var left = H.priceUsd - H.avgCostUsd
      pb.textContent = usd(left)
      pb.classList.toggle('is-gain', left > 1e-12)
      pb.classList.toggle('is-neg', left < -1e-12)
      pb.classList.toggle('is-zero', Math.abs(left) <= 1e-12)
      sub.textContent = 'Quote ' + usd(H.priceUsd) + ' minus ' + usd(H.avgCostUsd) + ' average inputs. Net to date ' + (s.marginUsd < 0 ? MINUS : '') + usd(Math.abs(s.marginUsd)) + ' across all briefs.'
    } else {
      pb.textContent = usd(0)
      pb.classList.add('is-zero')
    }
  }

  /* ---------- latest brief ---------- */
  function sellerOf(r) { return SELLERS[r.e.supplier] || { name: r.e.supplier, order: 5, what: '' } }

  function orderedBuys(buys) {
    return buys.slice().sort(function (a, b) {
      var d = sellerOf(a).order - sellerOf(b).order
      return d !== 0 ? d : a.seq - b.seq
    })
  }

  function renderBrief(D) {
    var b = chosen(D)
    var meta = $('#brief-meta')
    var sel = $('#brief-select')
    var calls = $('#calls')
    var spread = $('#spread')
    var basis = $('#cost-basis')
    var totals = $('#totals')

    // selector lists every brief, newest first
    var optSig = D.briefs.map(function (x) { return x.id + ':' + (state.tokens[x.token] ? state.tokens[x.token].symbol : '') }).join('|') + '#' + (b ? b.id : '')
    if (sel.getAttribute('data-sig') !== optSig) {
      sel.textContent = ''
      D.briefs.slice().reverse().forEach(function (x) {
        var o = el('option', '', tokenLabel(x.token) + '  ' + clock(x.ts) + '  ' + x.id)
        o.value = x.id
        sel.appendChild(o)
      })
      if (b) sel.value = b.id
      sel.disabled = D.briefs.length < 2
      sel.setAttribute('data-sig', optSig)
    }

    if (!b) {
      meta.textContent = 'No brief composed yet.'
      calls.textContent = ''
      calls.appendChild(el('li', 'state-line', 'The first brief appears here when a buyer pays for one.'))
      spread.textContent = ''
      spread.appendChild(el('p', 'state-line', 'Cost basis and margin appear with the first brief.'))
      basis.textContent = ''
      totals.textContent = ''
      $('#finding').textContent = 'Margin composes a brief when the first buyer pays.'
      return
    }

    var sig = [b.id, b.buys.length, b.sales.length, state.health ? state.health.priceUsd : '', state.hot || ''].join(':')
    var sale = b.sales[0]
    meta.textContent = ''
    meta.appendChild(document.createTextNode(tokenLabel(b.token) + ' '))
    var tid = el('span', 'id', b.token)
    meta.appendChild(tid)
    meta.appendChild(document.createTextNode(' composed ' + ago(b.ts) + ', sold ' + b.sales.length + (b.sales.length === 1 ? ' time' : ' times')))

    if (sig === state.briefSig) return
    var changedBrief = state.lastBriefId !== b.id
    state.lastBriefId = b.id
    state.briefSig = sig
    loadToken(b.token)

    // the finding under the title
    var f = $('#finding')
    f.textContent = ''
    if (b.sales.length) {
      f.appendChild(document.createTextNode('The latest brief cost '))
      f.appendChild(el('strong', '', usd(b.cost)))
      f.appendChild(document.createTextNode(' to compose and has sold for '))
      f.appendChild(el('strong', '', usd(b.rev)))
      f.appendChild(document.createTextNode(': '))
      f.appendChild(el('strong', 'gain', usd(b.margin) + ' margin'))
      f.appendChild(document.createTextNode('.'))
    } else {
      f.appendChild(document.createTextNode('The latest brief cost '))
      f.appendChild(el('strong', '', usd(b.cost)))
      f.appendChild(document.createTextNode(' to compose and is waiting for its first buyer.'))
    }

    renderCalls(b, calls)
    renderSpread(b, spread, changedBrief)
    renderBasis(b, basis)
    renderTotals(b, totals)
  }

  function renderCalls(b, ul) {
    ul.textContent = ''
    var dec = b.decoded
    if (!dec || !dec.verdicts || !dec.verdicts.length) {
      ul.appendChild(el('li', 'state-line', 'The calls for this brief are decoded for the newest three briefs. Its cost basis and sales are read from every ledger line.'))
      return
    }
    dec.verdicts.forEach(function (v) {
      var li = el('li', 'call')
      var top = el('div', 'call-top')
      top.appendChild(el('span', 'call-item', v.item))
      top.appendChild(el('span', 'pill pill-' + String(v.call).toLowerCase(), v.call))
      li.appendChild(top)
      li.appendChild(el('p', 'call-why', v.why))
      var srcs = (EVIDENCE[v.item] || []).map(function (key) {
        return b.buys.filter(function (r) { return r.e.supplier === key })[0]
      }).filter(Boolean)
      if (srcs.length) {
        var src = el('div', 'call-src')
        srcs.forEach(function (r) {
          var wrap = el('span')
          wrap.appendChild(document.createTextNode(sellerOf(r).name + ' ' + usd(r.e.usd) + ' '))
          var link = rowLink(r)
          if (link) wrap.appendChild(outLink(link, 'HashScan'))
          src.appendChild(wrap)
        })
        li.appendChild(src)
        li.addEventListener('mouseenter', function () { hot(srcs.map(function (r) { return r.seq })) })
        li.addEventListener('mouseleave', function () { hot(null) })
      }
      ul.appendChild(li)
    })
    if (dec.anchor && dec.anchor.url && /^https:\/\//.test(dec.anchor.url)) {
      var note = el('li', 'calls-note')
      note.appendChild(document.createTextNode('Anchored to ' + dec.anchor.source + ' SaucerSwap TVL ' + usd(dec.anchor.saucerswapTvlUsd, 0) + '. '))
      var a = el('a', 'link-out', 'Source')
      a.href = dec.anchor.url; a.target = '_blank'; a.rel = 'noopener noreferrer'
      a.appendChild(svgUse('i-out'))
      note.appendChild(a)
      ul.appendChild(note)
    }
  }

  function hot(seqs) {
    var on = seqs ? seqs.map(String) : []
    $$('.seg[data-seq], .cost-row[data-seq]').forEach(function (n) { n.classList.toggle('is-on', on.indexOf(n.getAttribute('data-seq')) !== -1) })
    $$('.bar').forEach(function (bar) { bar.classList.toggle('is-hover', on.length > 0) })
  }

  function renderSpread(b, host, animate) {
    host.textContent = ''
    var buys = orderedBuys(b.buys.concat(b.extra))
    var quote = state.health ? state.health.priceUsd : null
    var rows = b.sales.slice()
    var ghost = false
    if (!rows.length && quote) { rows = [{ ghost: true, e: { usd: quote }, ts: b.ts }]; ghost = true }
    var domain = Math.max(b.cost, rows.reduce(function (m, r) { return Math.max(m, r.e.usd) }, 0)) || 1
    host.classList.toggle('enter', !!animate)
    rows.forEach(function (r, idx) {
      var wrap = el('div', 'spread-row')
      var cap = el('div', 'spread-cap')
      var price = r.e.usd
      if (r.ghost) {
        cap.appendChild(el('strong', '', 'At the current quote'))
        cap.appendChild(document.createTextNode('no buyer yet'))
      } else {
        cap.appendChild(el('strong', '', (idx === 0 ? 'First sale' : 'Sale ' + (idx + 1)) + ' at ' + clock(r.ts)))
        if (r.e.ours) cap.appendChild(el('span', 'pill pill-own', 'agent-run purchase'))
        if (idx > 0 || r.e.cached) cap.appendChild(document.createTextNode(idx > 0 ? 'inputs already paid' : 'served from the cache'))
      }
      wrap.appendChild(cap)
      var bar = el('div', 'bar')
      bar.setAttribute('role', 'img')
      var withCost = idx === 0
      var costShown = withCost ? b.cost : 0
      var margin = price - costShown
      var spreadLabel = (r.ghost ? usd(price) + ' quote' : usd(margin) + ' margin')
      bar.setAttribute('aria-label', 'Cost ' + usd(costShown) + ' then margin ' + usd(margin) + ' against a price of ' + usd(price))
      var n = withCost ? buys.length : 0
      if (withCost) buys.forEach(function (x, i) {
        var s = sellerOf(x)
        var seg = el('span', 'seg')
        seg.style.setProperty('--g', (x.e.usd / domain * 1000).toFixed(3))
        seg.style.setProperty('--c', 'var(--seg-' + Math.min(s.order + 1, 5) + ')')
        seg.style.setProperty('--i', String(i))
        seg.setAttribute('data-seq', String(x.seq))
        seg.tabIndex = 0
        seg.setAttribute('aria-label', s.name + ' ' + usd(x.e.usd))
        seg.title = s.name + ' ' + usd(x.e.usd)
        seg.addEventListener('mouseenter', function () { hot([x.seq]) })
        seg.addEventListener('mouseleave', function () { hot(null) })
        seg.addEventListener('focus', function () { hot([x.seq]) })
        seg.addEventListener('blur', function () { hot(null) })
        bar.appendChild(seg)
      })
      bar.style.setProperty('--n', String(n))
      var gap = el('span', 'gap' + (withCost ? '' : ' only') + (r.ghost ? ' is-quote' : ''))
      gap.style.setProperty('--g', (Math.max(margin, 0) / domain * 1000).toFixed(3))
      gap.style.setProperty('--n', String(n))
      if (margin / domain > 0.14) gap.appendChild(el('span', '', spreadLabel))
      bar.appendChild(gap)
      var tick = el('i', 'tick')
      tick.style.setProperty('--n', String(n))
      bar.appendChild(tick)
      wrap.appendChild(bar)
      var fig = el('div', 'spread-fig')
      fig.appendChild(el('b', '', usd(price)))
      fig.appendChild(el('small', '', 'price'))
      wrap.appendChild(fig)
      host.appendChild(wrap)
    })
    var axis = el('div', 'axis')
    axis.appendChild(el('span', '', usd(0, 2)))
    axis.appendChild(el('span', '', usd(domain / 2)))
    axis.appendChild(el('span', '', usd(domain)))
    host.appendChild(axis)
  }

  function renderBasis(b, host) {
    host.textContent = ''
    var buys = orderedBuys(b.buys)
    if (!buys.length) { host.appendChild(el('p', 'state-line', 'No supplier calls are recorded for this brief.')); return }
    buys.forEach(function (x) {
      var s = sellerOf(x)
      var row = el('div', 'cost-row')
      row.setAttribute('data-seq', String(x.seq))
      var sw = el('span', 'sw')
      sw.style.setProperty('--c', 'var(--seg-' + Math.min(s.order + 1, 5) + ')')
      row.appendChild(sw)
      var name = el('div', 'cost-name')
      name.appendChild(el('b', '', s.name))
      name.appendChild(el('span', '', s.what))
      row.appendChild(name)
      row.appendChild(el('div', 'cost-paid', usd(x.e.usd)))
      var rc = el('div', 'cost-rcpt')
      if (x.e.tx) {
        var ok = el('span', 'confirmed')
        ok.appendChild(svgUse('i-check'))
        ok.appendChild(document.createTextNode('Confirmed'))
        rc.appendChild(ok)
      }
      var link = rowLink(x)
      if (link) rc.appendChild(outLink(link, 'HashScan'))
      if (x.e.tx) rc.appendChild(copyBtn(x.e.tx, 'Copy transaction id for ' + s.name))
      row.appendChild(rc)
      row.addEventListener('mouseenter', function () { hot([x.seq]) })
      row.addEventListener('mouseleave', function () { hot(null) })
      host.appendChild(row)
    })
    b.extra.forEach(function (x) {
      var row = el('div', 'cost-row')
      var sw = el('span', 'sw'); sw.style.setProperty('--c', 'var(--seg-5)'); row.appendChild(sw)
      var name = el('div', 'cost-name'); name.appendChild(el('b', '', x.e.cat || 'cost')); name.appendChild(el('span', '', 'Ledger write')); row.appendChild(name)
      row.appendChild(el('div', 'cost-paid', usd(x.e.usd)))
      row.appendChild(el('div', 'cost-rcpt'))
      host.appendChild(row)
    })
  }

  function tot(label, value, cls, sub) {
    var d = el('div', 'tot' + (cls ? ' ' + cls : ''))
    d.appendChild(el('span', 'tot-label', label))
    d.appendChild(el('span', 'tot-fig' + (Math.abs(value) < 1e-12 ? ' is-zero' : '') + (value < -1e-12 ? ' is-neg' : ''), usd(value)))
    if (sub) d.appendChild(el('span', 'tot-sub', sub))
    return d
  }
  function renderTotals(b, host) {
    host.textContent = ''
    host.appendChild(tot('Cost basis', b.cost, '', b.buys.length + ' supplier calls'))
    host.appendChild(tot('Sold for', b.rev, '', b.sales.length + (b.sales.length === 1 ? ' sale' : ' sales')))
    host.appendChild(tot('Margin on this brief', b.margin, 'tot-margin', b.sales.length ? 'Sales minus cost basis' : 'Appears with the first sale'))
  }

  /* ---------- quote ---------- */
  function niceStep(max) {
    var raw = max / 3
    var p = Math.pow(10, Math.floor(Math.log10(raw)))
    var f = raw / p
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p
  }

  function renderQuote() {
    var H = state.health
    var L = state.ledger
    if (!H) return
    field('quote', usd(H.priceUsd))
    field('avgCostUsd', usd(H.avgCostUsd))
    field('usdcBalanceUsd', usd(H.usdcBalanceUsd))
    field('sales1h', String(H.salesLastHour))
    field('sales6h', String(H.salesLast6h))
    var left = H.priceUsd - H.avgCostUsd
    $('#quote-meta').textContent = H.reason + '. Each brief leaves ' + usd(left) + ' at this quote.'
    var mp = $('#mode-pill')
    mp.textContent = H.mode
    mp.className = 'pill ' + (H.mode === 'sell' ? 'pill-buy' : H.mode === 'conserve' ? 'pill-caution' : 'pill-avoid')

    var dec = L.rows.filter(function (r) { return r.e.k === 'decision' && r.e.action === 'price' })
    var ol = $('#decisions')
    ol.textContent = ''
    if (!dec.length) ol.appendChild(el('li', 'd-why', 'The agent has not set a price yet.'))
    dec.slice(-4).reverse().forEach(function (r) {
      var li = el('li')
      li.appendChild(el('span', 'd-time', clock(r.ts)))
      li.appendChild(el('span', 'd-price', usd(r.e.priceUsd)))
      li.appendChild(el('span', 'd-why', r.e.reason))
      ol.appendChild(li)
    })
    drawChart(dec, H)
  }

  var chartSig = ''
  function drawChart(dec, H) {
    var host = $('#price-chart')
    var W = host.clientWidth || 560
    var Ht = Math.max(190, host.clientHeight || 190)
    var sig = dec.map(function (r) { return r.seq }).join(',') + '|' + H.avgCostUsd + '|' + W + 'x' + Ht
    if (sig === chartSig) return
    chartSig = sig
    host.textContent = ''
    var NS = 'http://www.w3.org/2000/svg'
    var pl = 44, pr = 8, pt = 8, pb = 24
    var svg = document.createElementNS(NS, 'svg')
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + Ht)
    svg.setAttribute('width', W)
    svg.setAttribute('height', Ht)
    var mk = function (n, a) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); return e }
    var pts = dec.map(function (r) { return { t: new Date(r.ts).getTime(), v: r.e.priceUsd } })
    if (!pts.length) { host.textContent = ''; var none = document.createElement('p'); none.className = 'state-line'; none.textContent = 'Price decisions appear here once the agent sets a price.'; host.appendChild(none); return }
    var t0 = pts[0].t
    var t1 = Math.max(Date.now(), pts[pts.length - 1].t + 60000)
    var vmax = Math.max(H.avgCostUsd, pts.reduce(function (m, p) { return Math.max(m, p.v) }, 0)) * 1.1
    var step = niceStep(vmax)
    var top = Math.ceil(vmax / step) * step
    var x = function (t) { return pl + (t - t0) / (t1 - t0) * (W - pl - pr) }
    var y = function (v) { return pt + (1 - v / top) * (Ht - pt - pb) }
    for (var g = 0; g <= top + 1e-9; g += step) {
      svg.appendChild(mk('line', { class: 'grid', x1: pl, x2: W - pr, y1: y(g), y2: y(g) }))
      var tx = mk('text', { x: pl - 8, y: y(g) + 4, 'text-anchor': 'end' })
      tx.textContent = usd(g, step >= 0.01 ? 2 : 4)
      svg.appendChild(tx)
    }
    var grp = mk('g', { class: 'chart-draw' })
    var costY = y(H.avgCostUsd)
    // flat fill where price sits above input cost: the spread over time
    pts.forEach(function (p, i) {
      var xa = x(p.t), xb = x(i + 1 < pts.length ? pts[i + 1].t : t1)
      if (p.v > H.avgCostUsd) grp.appendChild(mk('rect', { class: 'spread-fill', x: xa, y: y(p.v), width: Math.max(xb - xa, 0), height: costY - y(p.v) }))
    })
    var d = ''
    pts.forEach(function (p, i) { d += (i ? 'H' + x(p.t) + 'V' : 'M' + x(p.t) + ' ') + (i ? y(p.v) : y(p.v)) })
    d += 'H' + x(t1)
    grp.appendChild(mk('line', { class: 'cost-line', x1: pl, x2: W - pr, y1: costY, y2: costY }))
    grp.appendChild(mk('path', { class: 'line', d: d }))
    pts.forEach(function (p) { grp.appendChild(mk('circle', { class: 'dot', cx: x(p.t), cy: y(p.v), r: 3 })) })
    svg.appendChild(grp)
    var l0 = mk('text', { x: pl, y: Ht - 4, 'text-anchor': 'start' }); l0.textContent = clock(dec[0].ts) + ' UTC'
    var l1 = mk('text', { x: W - pr, y: Ht - 4, 'text-anchor': 'end' }); l1.textContent = 'now'
    svg.appendChild(l0); svg.appendChild(l1)
    var lc = mk('text', { class: 'on-fill', x: W - pr - 4, y: costY - 6, 'text-anchor': 'end' }); lc.textContent = 'input cost ' + usd(H.avgCostUsd)
    svg.appendChild(lc)
    host.appendChild(svg)
  }

  /* ---------- buy ---------- */
  function renderBuy() {
    var tok = $('#buy-token').value.trim()
    var ok = /^0\.0\.\d+$/.test(tok)
    var hint = $('#buy-token-hint')
    hint.classList.toggle('is-bad', !ok && tok.length > 0)
    hint.textContent = ok || !tok.length ? 'An HTS token id such as ' + USDC[net()] + '.' : 'Use the form 0.0.12345.'
    var base = location.origin + '/api/brief?token=' + (ok ? tok : USDC[net()])
    var flag = net() === 'mainnet' ? '' : '--testnet '
    $('#cmd-curl').textContent = 'curl -i ' + base
    $('#cmd-ucp').textContent = 'curl ' + location.origin + '/.well-known/ucp'
    $('#cmd-buy').textContent = 'npx tsx scripts/x402-buy.ts ' + flag + base
    $$('[data-copy-cmd]').forEach(function (b) { b.disabled = !ok && tok.length > 0 })
    var note = $('.buy-note .id')
    if (note) note.textContent = USDC[net()]
  }

  /* ---------- briefs table ---------- */
  function renderBriefs(D) {
    var body = $('#briefs-body')
    var meta = $('#briefs-meta')
    var sel = chosen(D)
    body.textContent = ''
    var list = D.briefs.slice().reverse()
    meta.textContent = list.length ? list.length + (list.length === 1 ? ' brief' : ' briefs') + ' composed. Choose one to open its cost basis.' : 'No briefs composed yet.'
    if (!list.length) {
      var tr = el('tr', 'empty-row'); var td = el('td', '', 'A brief appears here after the first paid request.'); td.colSpan = 6; tr.appendChild(td); body.appendChild(tr)
      return
    }
    list.forEach(function (b) {
      loadToken(b.token)
      var tr = el('tr')
      tr.tabIndex = 0
      tr.setAttribute('role', 'button')
      tr.setAttribute('aria-selected', sel && sel.id === b.id ? 'true' : 'false')
      tr.setAttribute('aria-label', 'Open brief ' + b.id)
      var td1 = el('td'); td1.appendChild(el('span', 'time', clock(b.ts))); td1.appendChild(el('span', 't-abs', ' ' + ago(b.ts))); tr.appendChild(td1)
      var td2 = el('td'); var tk = el('div', 'token'); tk.appendChild(el('b', '', tokenLabel(b.token))); tk.appendChild(el('span', 'id', b.token)); td2.appendChild(tk); tr.appendChild(td2)
      var td3 = el('td')
      var strip = el('span', 'calls-strip')
      var counts = {}
      ;((b.decoded && b.decoded.verdicts) || []).forEach(function (v) { counts[v.call] = (counts[v.call] || 0) + 1 })
      var keys = ['BUY', 'CAUTION', 'AVOID'].filter(function (k) { return counts[k] })
      if (keys.length) keys.forEach(function (k) { strip.appendChild(el('span', 'mini pill-' + k.toLowerCase(), counts[k] + ' ' + k)) })
      else strip.appendChild(el('span', 'muted', '·'))
      td3.appendChild(strip); tr.appendChild(td3)
      tr.appendChild(el('td', 'num', usd(b.cost)))
      tr.appendChild(el('td', 'num' + (b.rev ? '' : ' muted'), b.sales.length ? usd(b.rev) + ' (' + b.sales.length + ')' : '·'))
      var m = el('td', 'num')
      m.appendChild(el('span', 'margin-cell ' + (!b.sales.length ? 'zero' : b.margin > 0 ? 'pos' : 'neg'), b.sales.length ? usd(b.margin) : '·'))
      tr.appendChild(m)
      var open = function () { state.pick = b.id; state.userPicked = true; state.briefSig = ''; renderAll(); $('#brief').scrollIntoView({ behavior: 'smooth', block: 'start' }) }
      tr.addEventListener('click', open)
      tr.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open() } })
      body.appendChild(tr)
    })
  }

  /* ---------- ledger ---------- */
  var MONEY = { sale: 1, buy: 1, cost: 1, capital: 1 }
  function describe(r) {
    var e = r.e
    var out = { kind: e.k, party: '', amt: '', cls: '' }
    if (e.k === 'sale') { out.kind = 'Sale'; out.party = e.buyer; out.amt = '+' + usd(e.usd); out.cls = e.ours ? 'zero' : 'in' }
    else if (e.k === 'buy') { out.kind = 'Supplier call'; out.party = (SELLERS[e.supplier] ? SELLERS[e.supplier].name : e.supplier) + ' ' + e.payTo; out.amt = MINUS + usd(e.usd) }
    else if (e.k === 'cost') { out.kind = 'Cost'; out.party = e.cat || ''; out.amt = MINUS + usd(e.usd) }
    else if (e.k === 'capital') { out.kind = 'Capital in'; out.party = e.source; out.amt = e.usdc ? '+' + usd(e.usdc) : e.hbar ? '+' + e.hbar + ' HBAR' : ''; out.cls = 'zero' }
    else if (e.k === 'brief') { out.kind = 'Brief composed'; out.party = tokenLabel(e.token) + ' ' + e.id; out.amt = usd(e.costUsd) ; out.cls = 'zero' }
    else if (e.k === 'decision') { out.kind = e.action === 'price' ? 'Price set' : e.action === 'shutdown' ? 'Paused' : e.action === 'resume' ? 'Resumed' : 'Decision ' + e.action; out.party = e.reason || 'self'; out.amt = e.priceUsd !== undefined ? usd(e.priceUsd) : ''; out.cls = 'zero' }
    else if (e.k === 'start') { out.kind = 'Agent online'; out.party = e.account; out.amt = '' }
    return out
  }

  function renderLedger() {
    var L = state.ledger
    var body = $('#ledger-body')
    var all = L.rows.slice().reverse()
    var shown = state.filter === 'money' ? all.filter(function (r) { return MONEY[r.e.k] }) : all
    var cap = state.showAll ? shown.length : Math.min(LEDGER_CAP, shown.length)
    $('#ledger-meta').textContent = L.rows.length + ' messages on topic ' + (L.topic || '') + ', newest first. Consensus time is UTC.'
    var more = $('#ledger-more')
    more.hidden = shown.length <= LEDGER_CAP
    more.textContent = state.showAll ? 'Show the latest ' + LEDGER_CAP : 'Show all ' + shown.length + ' lines'
    var maxSeq = L.rows.length ? L.rows[L.rows.length - 1].seq : 0
    body.textContent = ''
    if (!shown.length) {
      var tr = el('tr', 'empty-row'); var td = el('td', '', 'The ledger has no lines of this kind yet.'); td.colSpan = 6; tr.appendChild(td); body.appendChild(tr)
      state.seenSeq = maxSeq
      return
    }
    shown.slice(0, cap).forEach(function (r) {
      var d = describe(r)
      var tr = el('tr')
      if (!state.firstPaint && r.seq > state.seenSeq) tr.className = 'fresh'
      tr.appendChild(el('td', 'c-seq', String(r.seq)))
      var tt = el('td', 'c-time')
      var time = el('time', '', clock(r.ts))
      time.dateTime = r.ts
      time.title = r.ts.replace('T', ' ').replace('.000Z', ' UTC')
      tt.appendChild(time)
      tt.appendChild(el('span', 't-abs', ' ' + ago(r.ts)))
      tr.appendChild(tt)
      var tk = el('td', 'c-kind kind')
      tk.appendChild(document.createTextNode(d.kind))
      if (r.e.k === 'sale' && r.e.ours) { tk.appendChild(document.createTextNode(' ')); tk.appendChild(el('span', 'pill pill-own', 'agent-run purchase')) }
      tk.appendChild(el('span', 'party m-party muted', d.party))
      tr.appendChild(tk)
      tr.appendChild(el('td', 'c-party party', d.party))
      tr.appendChild(el('td', 'c-amt num amt ' + d.cls, d.amt))
      var tr2 = el('td', 'c-rcpt')
      var link = MONEY[r.e.k] ? rowLink(r) : null
      if (link) {
        var rc = el('span', 'row-link')
        rc.appendChild(outLink(link, 'HashScan'))
        if (r.e.tx) rc.appendChild(copyBtn(r.e.tx, 'Copy transaction id for ledger line ' + r.seq))
        tr2.appendChild(rc)
      }
      tr.appendChild(tr2)
      body.appendChild(tr)
    })
    state.seenSeq = maxSeq
  }

  /* ---------- status ---------- */
  function renderStatus() {
    var bn = $('#read-error')
    bn.hidden = !state.error
    if (state.error) bn.textContent = 'The ledger read failed (' + state.error + '). Margin retries every 6 seconds' + (state.readAt ? ' and keeps showing the last good read.' : '.')
    var s = $('#read-stamp')
    var age = Date.now() - state.readAt
    s.classList.remove('is-stale', 'is-error')
    if (state.error && !state.readAt) { s.textContent = 'Read failed: ' + state.error + '. Retrying.'; s.classList.add('is-error'); return }
    if (!state.readAt) { s.textContent = 'Reading the ledger'; return }
    if (state.error) { s.textContent = 'Read failed: ' + state.error + '. Showing the ' + new Date(state.readAt).toISOString().slice(11, 19) + ' UTC read.'; s.classList.add('is-error'); return }
    if (age > STALE_MS) { s.textContent = 'Last read ' + new Date(state.readAt).toISOString().slice(11, 19) + ' UTC. Ledger is over a minute old.'; s.classList.add('is-stale'); return }
    s.textContent = 'Live, read ' + new Date(state.readAt).toISOString().slice(11, 19) + ' UTC, every 6 seconds'
  }

  /* ---------- freshness ---------- */
  function renderFresh() {
    var p = $('#freshness')
    if (!state.ledger || !state.readAt) return
    var rows = state.ledger.rows
    var lastBrief = null
    for (var i = rows.length - 1; i >= 0; i--) { if (rows[i].e.k === 'brief') { lastBrief = rows[i]; break } }
    var read = new Date(state.readAt).toISOString().slice(11, 19) + ' UTC'
    var text = 'Ledger read ' + read + ', refreshing every 6 seconds. '
    if (!lastBrief) text += 'The first brief composes when a buyer pays.'
    else {
      var ageMs = Date.now() - Date.parse(lastBrief.ts)
      var left = Math.ceil((600000 - ageMs) / 60000)
      text += 'Latest brief composed ' + ago(lastBrief.ts) + '. '
      text += ageMs < 600000 ? 'It is served from the cache for ' + left + ' more ' + (left === 1 ? 'minute' : 'minutes') + '.' : 'The cache holds a brief for 10 minutes; the next buyer triggers a fresh composition at the live quote.'
    }
    p.textContent = text
  }

  function renderAll() {
    var D = derive()
    renderIdentity()
    renderMoney()
    renderBrief(D)
    renderQuote()
    renderBriefs(D)
    renderLedger()
    renderBuy()
    renderStatus()
    renderFresh()
    state.firstPaint = false
  }

  function poll() {
    var q = apiBase()
    return Promise.all([get('/api/ledger' + q), get('/api/health' + q).catch(function () { return null })])
      .then(function (res) {
        state.ledger = res[0]; state.health = res[1] || state.health; state.readAt = Date.now(); state.error = null
        renderAll()
      })
      .catch(function (e) {
        state.error = e && e.message ? e.message : String(e)
        renderStatus()
      })
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (ev) {
    var t = ev.target
    var btn = t.closest && t.closest('[data-copy], [data-copy-cmd], [data-copy-field]')
    if (btn) {
      var text = btn.getAttribute('data-copy') || ''
      if (btn.hasAttribute('data-copy-cmd')) text = $('#' + btn.getAttribute('data-copy-cmd')).textContent
      if (text) copy(text, btn)
      return
    }
    var f = t.closest && t.closest('[data-filter]')
    if (f) {
      state.filter = f.getAttribute('data-filter')
      $$('[data-filter]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === f)) })
      if (state.ledger) renderLedger()
      return
    }
    if (t.closest && t.closest('#ledger-more')) { state.showAll = !state.showAll; renderLedger(); return }
    var nav = t.closest && t.closest('.nav a')
    if (nav) closeMenu()
  })
  function copy(text, btn) {
    var done = function () {
      btn.classList.add('is-copied')
      var u = btn.querySelector('use'); var old = u && u.getAttribute('href')
      if (u) u.setAttribute('href', '#i-check')
      setTimeout(function () { btn.classList.remove('is-copied'); if (u && old) u.setAttribute('href', old) }, 1200)
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback)
    else fallback()
    function fallback() {
      var ta = document.createElement('textarea')
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'
      document.body.appendChild(ta); ta.select()
      try { document.execCommand('copy'); done() } catch (e) {}
      document.body.removeChild(ta)
    }
  }
  $('#brief-select').addEventListener('change', function (e) {
    state.pick = e.target.value; state.userPicked = true; state.briefSig = ''
    if (state.ledger) renderAll()
  })
  $('#buy-token').addEventListener('input', renderBuy)

  // mobile menu
  var toggle = $('#rail-toggle'), panel = $('#rail-panel')
  function closeMenu() { panel.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-label', 'Open menu'); document.documentElement.classList.remove('menu-open') }
  toggle.addEventListener('click', function () {
    var open = !panel.classList.contains('is-open')
    panel.classList.toggle('is-open', open)
    toggle.setAttribute('aria-expanded', String(open))
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu')
    document.documentElement.classList.toggle('menu-open', open)
  })
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu() })
  window.matchMedia('(min-width: 861px)').addEventListener('change', closeMenu)

  // scrollspy
  var links = $$('[data-nav]')
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (en.isIntersecting) links.forEach(function (a) { a.setAttribute('aria-current', String(a.getAttribute('data-nav') === en.target.id)) })
      })
    }, { rootMargin: '-20% 0px -70% 0px' })
    links.forEach(function (a) { var s = document.getElementById(a.getAttribute('data-nav')); if (s) io.observe(s) })
  }

  // chart follows width
  if ('ResizeObserver' in window) new ResizeObserver(function () { if (state.ledger && state.health) { chartSig = ''; renderQuote() } }).observe($('#price-chart'))

  renderBuy()
  poll()
  setInterval(poll, 6000)
  setInterval(function () { if (state.ledger) { renderStatus(); renderFresh() } }, 1000)
})()
