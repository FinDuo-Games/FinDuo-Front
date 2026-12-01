/** GET /api/steam/login → manda pra página de login da Steam (OpenID 2.0). A senha é digitada só na Steam. */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { configured, origin, redirect } from '../_steam.js'

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const base = origin(req)
  if (!configured()) return redirect(res, `${base}/perfil/integracoes?steam=indisponivel`)
  const params = new URLSearchParams({
    'openid.ns': 'http://specs.openid.net/auth/2.0',
    'openid.mode': 'checkid_setup',
    'openid.return_to': `${base}/api/steam/callback`,
    'openid.realm': base,
    'openid.identity': 'http://specs.openid.net/auth/2.0/identifier_select',
    'openid.claimed_id': 'http://specs.openid.net/auth/2.0/identifier_select',
  })
  redirect(res, `https://steamcommunity.com/openid/login?${params}`)
}
