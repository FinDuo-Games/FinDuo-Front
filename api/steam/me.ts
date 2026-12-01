/**
 * GET /api/steam/me → perfil e jogos de quem entrou com a Steam.
 * 401 sem sessão · 503 sem chave configurada · 502 se a Steam não responder.
 * Se o perfil ou a lista de jogos for privado na Steam, devolve `gamesPrivate: true` e a lista vazia.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { configured, json, sessionSteamId } from '../_steam.js'

interface OwnedGame { appid: number; name?: string; playtime_forever?: number; img_icon_url?: string }

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!configured()) return json(res, 503, { error: 'Integração com a Steam não configurada.' })
  const steamId = sessionSteamId(req)
  if (!steamId) return json(res, 401, { error: 'Entre com a Steam primeiro.' })

  const key = process.env.STEAM_API_KEY!
  const api = 'https://api.steampowered.com'
  try {
    const [summaryRes, gamesRes] = await Promise.all([
      fetch(`${api}/ISteamUser/GetPlayerSummaries/v2/?key=${key}&steamids=${steamId}`),
      fetch(`${api}/IPlayerService/GetOwnedGames/v1/?key=${key}&steamid=${steamId}&include_appinfo=1&include_played_free_games=1&format=json`),
    ])
    if (!summaryRes.ok) return json(res, 502, { error: 'A Steam não respondeu. Tente de novo daqui a pouco.' })
    const summary = (await summaryRes.json())?.response?.players?.[0]
    const owned: OwnedGame[] | undefined = gamesRes.ok ? (await gamesRes.json())?.response?.games : undefined

    const games = (owned ?? [])
      .map((g) => ({
        appid: g.appid,
        name: g.name ?? `App ${g.appid}`,
        hours: Math.round((g.playtime_forever ?? 0) / 6) / 10,
        icon: g.img_icon_url ? `https://media.steampowered.com/steamcommunity/public/images/apps/${g.appid}/${g.img_icon_url}.jpg` : undefined,
      }))
      .sort((a, b) => b.hours - a.hours)
      .slice(0, 50)

    json(res, 200, {
      steamId,
      name: summary?.personaname ?? 'Jogador Steam',
      avatar: summary?.avatarfull ?? summary?.avatarmedium ?? null,
      profileUrl: summary?.profileurl ?? `https://steamcommunity.com/profiles/${steamId}`,
      gamesPrivate: owned === undefined,
      games,
    })
  } catch {
    json(res, 502, { error: 'A Steam não respondeu. Tente de novo daqui a pouco.' })
  }
}
