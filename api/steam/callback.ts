/**
 * GET /api/steam/callback → a Steam devolve a pessoa pra cá. Confirmamos a resposta com a própria Steam
 * (check_authentication), guardamos o Steam ID num cookie assinado e voltamos pra tela de Integrações.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { configured, origin, redirect, sessionCookie, urlOf } from '../_steam.js'

const CLAIMED = /^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const base = origin(req)
  const back = (status: string, headers?: Record<string, string>) => redirect(res, `${base}/perfil/integracoes?steam=${status}`, headers)
  if (!configured()) return back('indisponivel')

  const q = urlOf(req).searchParams
  if (q.get('openid.mode') === 'cancel') return back('cancelado')
  const match = CLAIMED.exec(q.get('openid.claimed_id') ?? '')
  if (!match || q.get('openid.op_endpoint') !== 'https://steamcommunity.com/openid/login' || q.get('openid.return_to') !== `${base}/api/steam/callback`) return back('erro')

  /* pergunta pra Steam se essa resposta é dela mesmo */
  const check = new URLSearchParams(q)
  check.set('openid.mode', 'check_authentication')
  try {
    const r = await fetch('https://steamcommunity.com/openid/login', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: check,
    })
    const text = await r.text()
    if (!/is_valid\s*:\s*true/.test(text)) return back('erro')
  } catch {
    return back('erro')
  }
  back('ok', { 'set-cookie': sessionCookie(match[1]) })
}
