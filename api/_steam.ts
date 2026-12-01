/**
 * Base da integração com a Steam (funções do Vercel). Fica DESLIGADA até existirem as variáveis de ambiente:
 *   STEAM_API_KEY         chave da Steam Web API (https://steamcommunity.com/dev/apikey)
 *   STEAM_SESSION_SECRET  texto aleatório longo, usado pra assinar o cookie da sessão Steam
 * Sem elas, /api/steam/status responde { configured: false } e o app mostra o modo demonstração.
 *
 * Nada é guardado no servidor: o Steam ID verificado fica num cookie HttpOnly assinado.
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'

export const COOKIE = 'finduo_steam'
const MAX_AGE = 60 * 60 * 24 * 30 /* 30 dias */

export const configured = () => !!process.env.STEAM_API_KEY && (process.env.STEAM_SESSION_SECRET ?? '').length >= 16

/** Endereço público do app, a partir do pedido (funciona no domínio do Vercel e em previews). */
export function origin(req: IncomingMessage) {
  const proto = String(req.headers['x-forwarded-proto'] ?? 'https').split(',')[0]
  const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '')
  return `${proto}://${host}`
}

export const urlOf = (req: IncomingMessage) => new URL(req.url ?? '/', origin(req))

export function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(JSON.stringify(body))
}

export function redirect(res: ServerResponse, to: string, headers: Record<string, string | string[]> = {}) {
  res.writeHead(302, { location: to, 'cache-control': 'no-store', ...headers })
  res.end()
}

const sign = (value: string) => createHmac('sha256', process.env.STEAM_SESSION_SECRET ?? '').update(value).digest('base64url')

/** Cookie assinado com o Steam ID e a validade. */
export function sessionCookie(steamId: string) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE
  const value = `${steamId}.${exp}`
  return `${COOKIE}=${value}.${sign(value)}; Path=/api/steam; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Lax`
}

export const clearCookie = () => `${COOKIE}=; Path=/api/steam; Max-Age=0; HttpOnly; Secure; SameSite=Lax`

/** Steam ID da sessão, se o cookie existir, for válido e não tiver vencido. */
export function sessionSteamId(req: IncomingMessage): string | null {
  const raw = String(req.headers.cookie ?? '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))
  if (!raw) return null
  const [steamId, exp, mac] = raw.slice(COOKIE.length + 1).split('.')
  if (!/^\d{17}$/.test(steamId ?? '') || !exp || !mac) return null
  const expected = Buffer.from(sign(`${steamId}.${exp}`))
  const got = Buffer.from(mac)
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) return null
  if (Number(exp) < Date.now() / 1000) return null
  return steamId
}
