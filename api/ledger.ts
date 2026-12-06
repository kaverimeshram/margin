import { gunzipSync } from 'node:zlib'
import { summarize } from '../src/ledger'
import { verdicts } from '../src/verdicts'
import { mirror, net, topicFor, getJson, json, fail, hashscan } from './_lib'

// HashScan takes a transaction id as 0.0.x-seconds-nanos; SDK strings print 0.0.x@seconds.nanos
const txPath = (tx: string) => tx.replace(/^(0\.0\.\d+)@(\d+)\.(\d+)$/, '$1-$2-$3')

export async function GET(req: Request) {
  const n = net(req)
  const topic = topicFor(n)
  if (!topic) return json({ network: n, topic: null, rows: [], summary: summarize([]), before: null })
  try {
    const rows: any[] = []
    let url: string | null = `${mirror(n)}/api/v1/topics/${topic}/messages?limit=100&order=asc`
    while (url) {
      const j: any = await getJson(url)
      for (const m of j.messages ?? []) {
        let body: any
        try {
          body = JSON.parse(Buffer.from(m.message, 'base64').toString('utf8'))
        } catch {
          continue
        }
        if (!body?.e?.k) continue
        const e = body.e
        rows.push({
          seq: m.sequence_number,
          consensus: m.consensus_timestamp,
          ts: new Date(Number(m.consensus_timestamp.split('.')[0]) * 1000).toISOString(),
          payer: m.payer_account_id,
          e,
          hashscan: hashscan(n, 'transaction', m.consensus_timestamp),
          links: {
            tx: e.tx ? hashscan(e.k === 'fill' ? 'mainnet' : n, 'transaction', txPath(e.tx)) : null,
            taker: e.k === 'fill' && e.taker ? hashscan('mainnet', 'account', e.taker) : null,
          },
        })
      }
      url = j.links?.next ? mirror(n) + j.links.next : null
    }
    // decode the newest briefs so the page can show text and a call per item
    for (const r of rows.filter((x) => x.e.k === 'brief').slice(-3)) {
      try {
        const z = JSON.parse(gunzipSync(Buffer.from(r.e.z, 'base64')).toString('utf8'))
        r.decoded = { text: z.text, verdicts: verdicts(z.data ?? {}), anchor: z.data?.anchor ?? null }
      } catch {}
    }
    const start = rows.find((r) => r.e.k === 'start')
    return json(
      {
        network: n,
        topic,
        topicHashscan: hashscan(n, 'topic', topic),
        rows,
        summary: summarize(rows),
        before: start ? { seq: start.seq, ts: start.ts, account: start.e.account, uaid: start.e.uaid ?? null, endpoint: start.e.endpoint ?? null, hashscan: start.hashscan } : null,
      },
      5,
    )
  } catch (e) {
    return fail(e)
  }
}
