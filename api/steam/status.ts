/** GET /api/steam/status → { configured }. O app usa pra decidir entre o login real e o modo demonstração. */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { configured, json } from '../_steam.js'

export default function handler(_req: IncomingMessage, res: ServerResponse) {
  json(res, 200, { configured: configured() })
}
