/**
 * Login com a Steam e biblioteca de jogos. Fala com as funções do Vercel em /api/steam (pasta `api/`).
 *
 * Enquanto o servidor não tiver STEAM_API_KEY e STEAM_SESSION_SECRET (ou rodando só o Vite, sem as funções),
 * `available()` devolve false e a tela continua no modo demonstração (ID digitado à mão).
 */
import { fail, ok, type Result, type SteamProfile } from '@/domain/types'
import type { SteamService } from '@/services/contracts'
import { db } from '@/services/local/db'

const API = '/api/steam'

/** O servidor está com a integração ligada? Qualquer falha conta como "não". */
async function available(): Promise<boolean> {
  try {
    const r = await fetch(`${API}/status`, { headers: { accept: 'application/json' } })
    if (!r.ok || !r.headers.get('content-type')?.includes('application/json')) return false
    return (await r.json())?.configured === true
  } catch {
    return false
  }
}

/** Endereço do botão "Entrar com a Steam": navegação de verdade, a senha é digitada só no site da Steam. */
const loginUrl = () => `${API}/login`

/** Busca perfil e jogos da sessão Steam e guarda no aparelho. */
async function sync(now = Date.now()): Promise<Result<SteamProfile>> {
  let r: Response
  try {
    r = await fetch(`${API}/me`, { headers: { accept: 'application/json' }, credentials: 'same-origin' })
  } catch {
    return fail('Sem conexão. Tente de novo quando a internet voltar.')
  }
  const body = await r.json().catch(() => null)
  if (!r.ok || !body) return fail(body?.error ?? 'Não deu pra falar com a Steam agora.')
  const profile: SteamProfile = { ...body, fetchedAt: now }
  db.integrations.steam = { linked: true, verified: true, handle: profile.name, at: now, steam: profile }
  db.me.ids = { ...db.me.ids, steam: profile.steamId }
  return ok(profile)
}

/** Sai da Steam: apaga o cookie no servidor e os dados deste aparelho. */
async function logout() {
  await fetch(`${API}/logout`, { method: 'POST', credentials: 'same-origin' }).catch(() => undefined)
  db.integrations.steam = { linked: false }
  const ids = { ...db.me.ids }
  delete ids.steam
  db.me.ids = ids
}

/** Mensagem pra cada volta do login (?steam=... na URL). */
export const STEAM_RETURN: Record<string, { text: string; error: boolean }> = {
  cancelado: { text: 'Login com a Steam cancelado.', error: false },
  erro: { text: 'A Steam não confirmou o login. Tente de novo.', error: true },
  indisponivel: { text: 'O login com a Steam ainda não está ligado neste servidor.', error: true },
}

export const steamService = { available, loginUrl, sync, logout } satisfies SteamService
