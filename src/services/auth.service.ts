/**
 * Sessão. Sem `VITE_API_URL`: sessão local simulada, sem senha guardada.
 * Com `VITE_API_URL`: login real no back (JWT) e sincronização do banco local com a API.
 */
import type { Plan } from '@/domain/types'
import type { AuthService } from '@/services/contracts'
import { db, resetPersonal } from '@/services/local/db'
import { cancelSims } from '@/services/local/simulator'
import { privacyService } from '@/services/privacy.service'
import { hasApi, HttpError } from '@/services/http'
import { flush, remoteSignIn, remoteSignOut, startSync } from '@/services/remote/sync'
import { deleteRemoteAccount } from '@/services/remote/players'
import { disablePush } from '@/services/remote/push'

export class AuthError extends Error {}

function authMessage(e: unknown): string {
  if (e instanceof HttpError) {
    if (e.status === 409) return 'Esse e-mail ou nick já está em uso.'
    if (e.status === 401) return 'E-mail ou senha errados.'
    if (e.status === 403) return 'Sua conta está suspensa pela moderação.'
    if (e.status === 400) return 'Confira os dados: senha com 8+ caracteres e nick só com letras, números e _.'
  }
  return 'Não deu pra falar com o servidor. Tente de novo.'
}

/** Entra (ou cria a conta, quando vem o nick). Conta nova começa do zero com o mundo de demonstração recém-criado. */
export async function signIn(email: string, nick?: string, delayMs = 700, password = '') {
  if (hasApi) {
    try {
      await remoteSignIn(email, password, nick)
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
  /** Plano em modo demonstração: troca na hora, sem cobrança. */
  setPlan(plan: Plan) {
    if (db.account) db.account.plan = plan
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
