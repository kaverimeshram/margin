// Public-surface gate for README.md, docs/** and FEEDBACK.md.
// Fails on banned characters, prize amounts, confession wording, missing README sections,
// and on any HashScan link or 0.0.x id that the matching Hedera mirror node does not return
// (transactions must have result SUCCESS).
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = join(import.meta.dirname, '..')
const MIRROR: Record<string, string> = {
  mainnet: 'https://mainnet.mirrornode.hedera.com/api/v1',
  testnet: 'https://testnet.mirrornode.hedera.com/api/v1',
}
const SECTIONS = ['Setup', 'Architecture', 'Economic model', 'Decision model', 'Evidence']
const CONFESS = ['honest', 'status', 'limitation', 'limitations', 'risk', 'risks', 'roadmap', 'known issue', 'known issues', 'not deployed', 'not audited', 'TODO', 'mock', 'mocks', 'mocked', 'placeholder', 'placeholders']

const walk = (d: string): string[] =>
  existsSync(d) ? readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : f.endsWith('.md') ? [join(d, f)] : [])) : []
const files = [...new Set([join(ROOT, 'README.md'), join(ROOT, 'FEEDBACK.md'), join(ROOT, 'docs', 'DEMO.md'), ...walk(join(ROOT, 'docs'))])]
const fails: string[] = []
const fail = (m: string) => fails.push(m)

// Code spans and fences are command text, not prose, so confession wording is checked outside them.
const prose = (t: string) => t.replace(/```[\s\S]*?```/g, (m) => m.replace(/[^\n]/g, ' ')).replace(/`[^`\n]*`/g, (m) => ' '.repeat(m.length))

for (const f of files) {
  const rel = relative(ROOT, f)
  if (!existsSync(f)) { fail(`${rel}: missing`); continue }
  const text = readFileSync(f, 'utf8')
  const p = prose(text).split('\n')
  text.split('\n').forEach((line, i) => {
    const at = `${rel}:${i + 1}`
    if (line.includes('\u2014')) fail(`${at}: em dash`)
    if (line.includes(' -- ')) fail(`${at}: " -- "`)
    if (/[$\u20ac\u00a3]\s?\d/.test(line) || /\bprize\b.*\d|\d.*\bprize\b/i.test(line)) fail(`${at}: prize or currency amount`)
    for (const w of CONFESS) {
      if (new RegExp(`\\b${w}\\b`, 'i').test(p[i])) fail(`${at}: confession word "${w}"`)
    }
  })
}

// Every repo path a public file cites must exist, so the docs never describe code the repo lacks.
for (const f of files) {
  if (!existsSync(f)) continue
  for (const m of readFileSync(f, 'utf8').matchAll(/(?<![\w/.-])((?:src|scripts|spikes|web|docs)\/[\w./-]*\w)/g)) {
    if (!existsSync(join(ROOT, m[1]))) fail(`${relative(ROOT, f)}: cites ${m[1]}, which is not in the repo`)
  }
}

// Every npm script must run a file that exists, and every `npm run X` a public file cites must be a script.
const scripts: Record<string, string> = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts ?? {}
for (const [name, cmd] of Object.entries(scripts))
  for (const m of cmd.matchAll(/(?:^|\s)((?:src|scripts|spikes)\/[\w./-]+\.ts)\b/g))
    if (!existsSync(join(ROOT, m[1]))) fail(`package.json: script "${name}" runs ${m[1]}, which is not in the repo`)
for (const f of files) {
  if (!existsSync(f)) continue
  for (const m of readFileSync(f, 'utf8').matchAll(/npm run ([\w:-]+)/g))
    if (!scripts[m[1]]) fail(`${relative(ROOT, f)}: cites npm run ${m[1]}, which package.json does not define`)
}

const readme = existsSync(join(ROOT, 'README.md')) ? readFileSync(join(ROOT, 'README.md'), 'utf8') : ''
const heads = [...readme.matchAll(/^#{1,3}\s+(.+)$/gm)].map((m) => m[1].toLowerCase())
for (const s of SECTIONS) if (!heads.some((h) => h.includes(s.toLowerCase()))) fail(`README.md: no section "${s}"`)

async function mirror(net: string, path: string): Promise<any | null> {
  for (let a = 0; a < 4; a++) {
    const r = await fetch(MIRROR[net] + path, { signal: AbortSignal.timeout(15000) })
    if (r.status === 429) { await new Promise((ok) => setTimeout(ok, 1500 * (a + 1))); continue }
    if (r.status === 404 || r.status === 400) return null
    if (!r.ok) throw new Error(`${net}${path} -> ${r.status}`)
    return r.json()
  }
  throw new Error(`${net}${path} -> 429 after retries`)
}

// Transaction ids: 0.0.x@s.n, 0.0.x-s-n, consensus timestamp s.n, or a 0x hash.
async function txResult(net: string, id: string): Promise<string | null> {
  if (/^0x[0-9a-f]{64,96}$/i.test(id)) {
    const j = await mirror(net, `/contracts/results/${id}`)
    if (j) return j.result
    const t = await mirror(net, `/transactions/${id}`)
    return t?.transactions?.[0]?.result ?? null
  }
  if (/^\d+\.\d+$/.test(id)) {
    const j = await mirror(net, `/transactions?timestamp=${id}`)
    return j?.transactions?.[0]?.result ?? null
  }
  const norm = id.replace('@', '-').replace(/^(0\.0\.\d+)-(\d+)\.(\d+)$/, '$1-$2-$3')
  const j = await mirror(net, `/transactions/${norm}`)
  return j?.transactions?.[0]?.result ?? null
}

const ENTITY: Record<string, string> = { account: 'accounts', topic: 'topics', token: 'tokens', contract: 'contracts' }

async function main() {
  const cited = ['README.md', 'docs/DEMO.md'].filter((f) => existsSync(join(ROOT, f))).map((f) => [f, readFileSync(join(ROOT, f), 'utf8')] as const)
  const links = new Map<string, string>()
  const ids = new Map<string, { file: string; nets: string[] }>()
  for (const [f, t] of cited) {
    for (const m of t.matchAll(/https:\/\/hashscan\.io\/(mainnet|testnet)\/([a-z]+)\/([^\s)\]>"'#?]+)/g)) links.set(m[0], f)
    t.split('\n').forEach((line) => {
      for (const m of line.matchAll(/(?<![\d.\/@-])0\.0\.(\d+)(?![\d@-]|\.\d)/g)) {
        if (m[1] === '0') continue
        const id = `0.0.${m[1]}`
        const nets = /testnet/i.test(line) && !/mainnet/i.test(line) ? ['testnet'] : /mainnet/i.test(line) && !/testnet/i.test(line) ? ['mainnet'] : ['mainnet', 'testnet']
        if (!ids.has(id)) ids.set(id, { file: f, nets })
      }
    })
  }
  for (const [url, f] of links) {
    const [, net, kind, rawId] = url.match(/hashscan\.io\/(mainnet|testnet)\/([a-z]+)\/([^\s)\]>"'#?]+)/)!
    const id = decodeURIComponent(rawId).split('/')[0]
    if (kind === 'transaction' || kind === 'tx') {
      const res = await txResult(net, id)
      if (res === null) fail(`${f}: ${url}: transaction not on ${net} mirror`)
      else if (res !== 'SUCCESS') fail(`${f}: ${url}: result ${res}`)
      else console.log(`ok   ${net} tx ${id} SUCCESS`)
    } else if (ENTITY[kind]) {
      const j = await mirror(net, `/${ENTITY[kind]}/${id}`)
      if (!j || j.deleted) fail(`${f}: ${url}: ${kind} not on ${net} mirror`)
      else console.log(`ok   ${net} ${kind} ${id}`)
    } else fail(`${f}: ${url}: unknown HashScan path "${kind}"`)
  }
  for (const [id, { file, nets }] of ids) {
    let found = ''
    for (const net of nets) {
      for (const kind of ['accounts', 'topics', 'tokens', 'contracts']) {
        const j = await mirror(net, `/${kind}/${id}`)
        if (j && !j.deleted) { found = `${net} ${kind}`; break }
      }
      if (found) break
    }
    if (found) console.log(`ok   ${id} ${found}`)
    else fail(`${file}: ${id} not found on ${nets.join(' or ')} mirror`)
  }
  console.log(`docs:check scanned ${files.length} files, ${links.size} HashScan links, ${ids.size} entity ids`)
  if (fails.length) {
    fails.forEach((m) => console.log('FAIL ' + m))
    process.exit(1)
  }
  console.log('PASS docs:check')
}

main().catch((e) => {
  console.error('FAIL docs:check', e.message)
  process.exit(1)
})
