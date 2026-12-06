// Composes one brief now (buys from the live suppliers, writes the ledger) and prints it. npx tsx scripts/brief.ts [token]
import { getBrief } from '../src/brief'

getBrief(process.argv[2] ?? '0.0.429274')
  .then((b) => console.log(JSON.stringify(b, null, 2)))
  .catch((e) => {
    console.error(String(e?.message ?? e))
    process.exit(1)
  })
