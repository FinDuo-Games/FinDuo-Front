/** POST /api/steam/logout → apaga o cookie da sessão Steam. */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { clearCookie, json } from '../_steam.js'

export default function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Use POST.' })
  res.setHeader('set-cookie', clearCookie())
  json(res, 200, { ok: true })
}
