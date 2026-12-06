// Local run of the same Hono app Vercel serves: npx tsx scripts/serve.ts [port]
import { serve } from '@hono/node-server'
import { buildApp } from '../src/server'

const port = Number(process.argv[2] ?? 3402)
serve({ fetch: buildApp().fetch, port }, () => console.log('margin listening on http://localhost:' + port))
