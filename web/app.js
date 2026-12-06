(function () {
  'use strict'
  var $ = function (s, r) { return (r || document).querySelector(s) }
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)) }
  var state = { ledger: null, health: null, tab: 'quote', painted: false, sig: '' }

  var usd = function (v, d) {
    if (v === null || v === undefined || isNaN(v)) return '·'
    var n = Math.abs(v)
    var dp = d !== undefined ? d : n > 0 && n < 1 ? 4 : 2
    return (v < 0 ? '-$' : '$') + n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp })
  }
  var stamp = function (iso) { return iso ? iso.slice(5, 10) + ' ' + iso.slice(11, 19) : '·' }
  var short = function (s, a, b) { return s && s.length > a + b + 1 ? s.slice(0, a) + '...' + s.slice(-b) : s || '' }
  var el = function (tag, cls, text) {
    var e = document.createElement(tag)
    if (cls) e.className = cls
    if (text !== undefined) e.textContent = text
    return e
  }
  var field = function (name, text, cls) {
    $$('[data-field="' + name + '"]').forEach(function (n) {
      n.textContent = text
      if (cls !== undefined) n.className = n.className.replace(/\bneg\b/g, '').trim() + (cls ? ' ' + cls : '')
    })
  }
  var safeLink = function (u) { return typeof u === 'string' && /^https:\/\/hashscan\.io\//.test(u) ? u : null }
  var net = function () { return (state.ledger && state.ledger.network) || 'testnet' }
  var hs = function (kind, id) { return 'https://hashscan.io/' + net() + '/' + kind + '/' + id }
  var rowLink = function (r) { return safeLink(r.links && r.links.tx) || safeLink(r.e.hashscan) || safeLink(r.hashscan) }

  function get(url) {
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok) throw new Error(j.error || r.status)
        return j
      })
    })
  }

  function setCopy(name, value) {
    $$('[data-copy-field="' + name + '"]').forEach(function (b) { b.setAttribute('data-copy', value || '') })
  }

  function renderIdentity() {
    var L = state.ledger
    var b = L.before
    var uaid = b && b.uaid
    field('uaid', uaid ? short(uaid, 26, 22) : '·')
    setCopy('uaid', uaid)
    var acct = b && b.account
    field('account', acct || '·')
    setCopy('account', acct)
    field('topic', L.topic || '·')
    setCopy('topic', L.topic)
    if (acct) $('#account-link').href = hs('account', acct)
    if (L.topic) $('#topic-link').href = L.topicHashscan || hs('topic', L.topic)
  }

  function renderMoney() {
    var s = state.ledger.summary
    field('revenueUsd', usd(s.revenueUsd))
    field('salesCount', String(s.salesFromOthers))
    field('costUsd', usd(s.costUsd))
    field('purchasesCount', String(s.buys))
    field('marginUsd', usd(s.marginUsd), s.marginUsd < 0 ? 'neg' : '')
    field('ownSalesUsd', usd(s.ourSalesUsd))
    field('capitalUsd', usd(s.capitalUsd))
  }

  function renderPrice() {
    var H = state.health
    if (!H) return
    var quote = state.tab === 'quote'
    field('priceUsd', usd(quote ? H.priceUsd : H.avgCostUsd))
    field('mode', quote ? H.mode : 'trailing')
    field('reason', quote ? H.reason : 'average cost of composing one brief over the last five briefs')
    field('avgInputCostUsd', usd(H.avgCostUsd))
    field('usdcBalance', usd(H.usdcBalanceUsd))
    field('sales1h', String(H.salesLastHour))
    field('sales6h', String(H.salesLast6h))
    var list = $('#decisions')
    list.textContent = ''
    var dec = state.ledger.rows.filter(function (r) { return r.e.k === 'decision' && r.e.action === 'price' }).slice(-5).reverse()
    if (!dec.length) list.appendChild(el('li', 'empty-note', 'no price decisions yet'))
    dec.forEach(function (r) {
      var li = el('li')
      li.appendChild(el('span', 'slot', usd(r.e.priceUsd)))
      li.appendChild(el('span', 'slot d-reason', r.e.reason))
      list.appendChild(li)
    })
  }

  function ledgerRow(r) {
    var e = r.e
    var tr = el('tr', 'ledger-row' + (e.k === 'sale' ? ' is-sale' : e.k === 'buy' ? ' is-buy' : ''))
    var link = rowLink(r)
    if (link) tr.setAttribute('data-href', link)
    tr.appendChild(el('td', '', String(r.seq)))
    tr.appendChild(el('td', '', stamp(r.ts)))
    var tdKind = el('td', 'num')
    tdKind.appendChild(el('span', 'kind-badge', e.k === 'decision' && e.action !== 'price' ? 'decision ' + e.action : e.k))
    tr.appendChild(tdKind)
    var amt = el('td', 'num')
    var party = ''
    if (e.k === 'sale') {
      amt.className = 'num ' + (e.ours ? 'amt-muted' : 'amt-in')
      amt.textContent = '+' + usd(e.usd)
      party = e.buyer
    } else if (e.k === 'buy') {
      amt.className = 'num amt-out'
      amt.textContent = '-' + usd(e.usd)
      party = e.supplier + ' ' + e.payTo
    } else if (e.k === 'cost') {
      amt.className = 'num amt-out'
      amt.textContent = '-' + usd(e.usd)
      party = e.cat
    } else if (e.k === 'decision') {
      amt.textContent = e.priceUsd !== undefined ? usd(e.priceUsd) : ''
      party = 'self'
    } else if (e.k === 'capital') {
      amt.textContent = e.usdc ? usd(e.usdc) : e.hbar ? e.hbar + ' HBAR' : ''
      party = e.source
    } else if (e.k === 'brief') {
      amt.textContent = usd(e.costUsd)
      party = e.token
    } else if (e.k === 'start') {
      party = e.account
    }
    tr.appendChild(amt)
    var tdP = el('td', 'num', party)
    if (e.k === 'sale' && e.ours) tdP.appendChild(el('span', 'own-tag', ' (own account)'))
    tr.appendChild(tdP)
    var tdT = el('td', 'num')
    if (link) {
      var a = el('a', 'tx-link', 'HashScan ↗')
      a.href = link
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      tdT.appendChild(a)
    }
    tr.appendChild(tdT)
    return tr
  }

  function renderLedger() {
    var body = $('#ledger-body')
    var rows = state.ledger.rows.slice().reverse().slice(0, 80)
    var sig = rows.length ? rows[0].seq + ':' + state.ledger.rows.length : 'empty'
    if (sig === state.sig) return
    state.sig = sig
    body.textContent = ''
    if (!rows.length) {
      var tr = el('tr', 'ledger-row')
      var td = el('td', '', 'the ledger has no lines yet')
      td.colSpan = 6
      tr.appendChild(td)
      body.appendChild(tr)
    }
    rows.forEach(function (r, i) {
      var tr = ledgerRow(r)
      if (!state.painted) tr.style.animationDelay = Math.min(i, 24) * 40 + 'ms'
      else tr.style.opacity = '1'
      tr.classList.add('in-view')
      body.appendChild(tr)
    })
    state.painted = true
  }

  var PROVIDES = {
    bunker: ['bunker', 'token risk grade, key powers, findings'],
    pqm: ['pqm-agent', 'pool mode, volatility, pool vs reference deviation'],
    'vouch-price': ['usevouch', 'HBAR price'],
    'vouch-signal': ['usevouch', 'news stance'],
    'copay-divergence': ['copay', 'SaucerSwap vs Uniswap divergence in bps'],
    'writer:rhizo': ['rhizo', 'paid inference that writes the brief']
  }

  function latestBrief() {
    var rows = state.ledger.rows
    var briefs = rows.filter(function (r) { return r.e.k === 'brief' })
    var withSale = briefs.filter(function (b) { return rows.some(function (r) { return r.e.k === 'sale' && r.e.brief === b.e.id }) })
    return (withSale.length ? withSale : briefs).slice(-1)[0] || null
  }

  function renderBrief() {
    var br = latestBrief()
    var tbody = $('#brief-table tbody')
    var meta = $('#brief-meta')
    var sample = $('#brief-sample')
    tbody.textContent = ''
    if (!br) {
      meta.textContent = 'no brief composed yet'
      sample.querySelectorAll('.empty-note').forEach(function (n) { n.remove() })
      field('briefCost', '·')
      field('briefSale', '·')
      field('briefMargin', '·')
      return
    }
    var rows = state.ledger.rows
    var buys = rows.filter(function (r) { return r.e.k === 'buy' && r.e.brief === br.e.id })
    var sales = rows.filter(function (r) { return r.e.k === 'sale' && r.e.brief === br.e.id })
    var sale = sales.slice(-1)[0]
    buys.forEach(function (r) {
      var info = PROVIDES[r.e.supplier] || [r.e.supplier, '']
      var tr = el('tr')
      tr.appendChild(el('td', 'supplier-name', info[0]))
      tr.appendChild(el('td', '', info[1]))
      tr.appendChild(el('td', 'num amt-out', usd(r.e.usd)))
      var td = el('td', 'num')
      var link = rowLink(r)
      if (link) {
        var a = el('a', 'tx-link', 'HashScan ↗')
        a.href = link
        a.target = '_blank'
        a.rel = 'noopener noreferrer'
        td.appendChild(a)
      }
      tr.appendChild(td)
      tbody.appendChild(tr)
    })
    var cost = buys.reduce(function (s, r) { return s + r.e.usd }, 0)
    var hcs = rows.filter(function (r) { return r.e.k === 'cost' && r.e.note === br.e.id }).reduce(function (s, r) { return s + r.e.usd }, 0)
    var total = cost + hcs
    meta.textContent = 'token ' + br.e.token + (sale ? ' · sold to ' + sale.e.buyer + (sale.e.ours ? ' (own account)' : '') + ' at ' + stamp(sale.ts) : ' · composed ' + stamp(br.ts)) + (sale ? ' · sale ' + usd(sale.e.usd) : '')
    field('briefCost', usd(total))
    field('briefSale', sale ? usd(sale.e.usd) : '·')
    field('briefMargin', sale ? usd(sale.e.usd - total) : '·')
    var dec = br.decoded
    sample.querySelectorAll('.brief-sample-item, .empty-note').forEach(function (n) { n.remove() })
    var legend = sample.querySelector('.brief-sample-calls')
    if (!dec || !dec.verdicts || !dec.verdicts.length) {
      var note = el('div', 'brief-sample-item empty-note', 'this brief carries no per-item calls')
      sample.insertBefore(note, legend)
      return
    }
    dec.verdicts.forEach(function (v) {
      var box = el('div', 'brief-sample-item')
      var top = el('div', 'brief-sample-top')
      var strong = el('strong')
      strong.appendChild(el('span', 'slot', v.item))
      top.appendChild(strong)
      top.appendChild(el('span', 'call-badge ' + String(v.call).toLowerCase(), v.call))
      box.appendChild(top)
      box.appendChild(el('div', '', v.why))
      sample.insertBefore(box, legend)
    })
  }

  function renderAll() {
    renderIdentity()
    renderMoney()
    renderPrice()
    renderLedger()
    renderBrief()
    field('lastRead', new Date().toISOString().slice(11, 19) + ' UTC')
  }

  function poll() {
    return Promise.all([get('/api/ledger'), get('/api/health').catch(function () { return null })])
      .then(function (res) {
        state.ledger = res[0]
        state.health = res[1]
        renderAll()
      })
      .catch(function (e) {
        field('lastRead', 'read failed: ' + (e && e.message ? e.message : e))
      })
  }

  // copy buttons
  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest && ev.target.closest('.copy-btn')
    if (btn) {
      var text = btn.getAttribute('data-copy') || ''
      if (text && navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(function () {})
      btn.classList.add('is-copied')
      setTimeout(function () { btn.classList.remove('is-copied') }, 160)
      return
    }
    var tab = ev.target.closest && ev.target.closest('.price-tab')
    if (tab) {
      $$('.price-tab').forEach(function (t) {
        t.classList.remove('is-active')
        t.setAttribute('aria-selected', 'false')
      })
      tab.classList.add('is-active')
      tab.setAttribute('aria-selected', 'true')
      state.tab = tab.getAttribute('data-tab')
      renderPrice()
      return
    }
    var row = ev.target.closest && ev.target.closest('.ledger-row[data-href]')
    if (row && !ev.target.closest('a')) window.open(row.getAttribute('data-href'), '_blank', 'noopener,noreferrer')
  })

  poll()
  setInterval(poll, 6000)
})()
