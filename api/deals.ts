/** GET /api/deals (bundle) and /api/deals?game=<steamAppId> (details). See `_deals.ts`. */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { handleDeals } from './_deals.js'

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return handleDeals(req, res)
}
