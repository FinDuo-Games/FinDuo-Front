/**
 * Sessão. Sem `VITE_API_URL`: sessão local simulada, sem senha guardada.
 * Com `VITE_API_URL`: login real no back (JWT) e sincronização do banco local com a API.
 */
import { fail, ok, type Plan, type Result } from '@/domain/types'
import type { AuthService } from '@/services/contracts'
import { db, resetPersonal } from '@/services/local/db'
import { cancelSims } from '@/services/local/simulator'
import { privacyService } from '@/services/privacy.service'
import { hasApi, http, HttpError } from '@/services/http'
import { flush, remoteSignIn, remoteSignOut, startSync } from '@/services/remote/sync'
import { deleteRemoteAccount } from '@/services/remote/players'
import { disablePush } from '@/services/remote/push'

export class AuthError extends Error {}

/** Idade mínima pra criar conta. O back confere de novo com `MIN_AGE`. */
export const MIN_AGE = 16

export function ageOf(birthDate: string, now = new Date()): number {
  const b = new Date(`${birthDate}T00:00:00`)
  let age = now.getFullYear() - b.getFullYear()
  if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) age--
  return age
}

/** Pede o link de nova senha. Responde igual exista ou não a conta. */
export async function requestPasswordReset(email: string) {
  if (!hasApi) throw new AuthError('A recuperação por e-mail precisa do servidor. No modo demonstração, crie uma conta nova.')
  try {
    await http('/auth/forgot-password', { method: 'POST', json: { email: email.trim().toLowerCase() } })
  } catch (e) {
    throw new AuthError(authMessage(e))
  }
}

export async function resetPassword(token: string, password: string) {
  try {
    await http('/auth/reset-password', { method: 'POST', json: { token, password } })
  } catch (e) {
    throw new AuthError(e instanceof HttpError && e.status === 400 ? 'Esse link expirou ou já foi usado. Peça outro.' : authMessage(e))
  }
}

export async function verifyEmail(token: string) {
  try {
    await http('/auth/verify-email', { method: 'POST', json: { token } })
  } catch (e) {
    throw new AuthError(e instanceof HttpError && e.status === 400 ? 'Esse link expirou ou já foi usado.' : authMessage(e))
  }
}

export async function resendVerification() {
  if (hasApi) await http('/auth/verify-email/resend', { method: 'POST' })
}

function authMessage(e: unknown): string {
  if (e instanceof HttpError) {
    if (e.status === 429) return 'Muitas tentativas. Espere um minuto e tente de novo.'
    if (e.status === 409) return 'Esse e-mail ou nick já está em uso.'
    if (e.status === 401) return 'E-mail ou senha errados.'
    if (e.status === 403) return 'Sua conta está suspensa pela moderação.'
    if (e.status === 400) {
      const msg = (e.body as { message?: unknown } | undefined)?.message
      if (typeof msg === 'string' && msg.startsWith('Minimum age')) return `Você precisa ter pelo menos ${MIN_AGE} anos.`
      return 'Confira os dados: senha com 8+ caracteres e nick só com letras, números e _.'
    }
  }
  return 'Não deu pra falar com o servidor. Tente de novo.'
}

/** Entra (ou cria a conta, quando vem o nick). Conta nova começa do zero com o mundo de demonstração recém-criado. */
export async function signIn(email: string, nick?: string, delayMs = 700, password = '', birthDate?: string) {
  if (hasApi) {
    try {
      await remoteSignIn(email, password, nick, birthDate)
    } catch (e) {
      throw new AuthError(authMessage(e))
    }
  } else {
    await new Promise((r) => setTimeout(r, delayMs))
  }
  const isNew = !!nick?.trim()
  const plan = db.account?.plan ?? 'free'
  if (isNew) {
    cancelSims()
    resetPersonal()
    db.me.tag = nick!.trim()
    db.me.games = []
  }
  db.account = { email: email.trim().toLowerCase(), since: Date.now(), onboarded: !isNew, plan }
  if (hasApi) {
    if (!isNew) db.account = null
    try {
      await startSync()
    } catch (e) {
      remoteSignOut()
      throw new AuthError(authMessage(e))
    }
    db.account ??= { email: email.trim().toLowerCase(), since: Date.now(), onboarded: true, plan }
  }
}

export const authService = {
  signIn,
  signOut() {
    if (hasApi) {
      /* this device stops getting pushes for the account that is leaving */
      void disablePush(true).then(flush).finally(remoteSignOut)
    }
    db.account = null
  },
  finishOnboarding() {
    if (db.account) db.account.onboarded = true
  },
  /**
   * Plano em modo demonstração, sem cobrança. Com back, quem manda é a assinatura no servidor
   * (`/subscriptions/dev-grant`, só liga com ALLOW_DEV_SUBSCRIPTIONS); o sync devolve o plano real.
   */
  async setPlan(plan: Plan): Promise<Result> {
    if (hasApi) {
      try {
        await http('/subscriptions/dev-grant', { method: 'POST', json: { plan: plan === 'plus' ? 'PLUS' : 'FREE', days: 30 } })
      } catch (e) {
        return fail(e instanceof HttpError && e.status === 403 ? 'O Plus ainda não está disponível.' : 'Não deu pra falar com o servidor. Tente de novo.')
      }
    }
    if (db.account) db.account.plan = plan
    return ok(undefined)
  },
  /** Exclui a conta: no servidor (quando existe) e tudo deste aparelho. */
  async deleteAccount() {
    if (hasApi) {
      await deleteRemoteAccount()
      remoteSignOut()
    }
    await privacyService.wipe()
  },
} satisfies AuthService
