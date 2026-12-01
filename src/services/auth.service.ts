/** Sessão local simulada. Nenhuma senha é guardada; nenhum servidor é chamado. */
import type { Plan } from '@/domain/types'
import type { AuthService } from '@/services/contracts'
import { db, resetPersonal } from '@/services/local/db'
import { cancelSims } from '@/services/local/simulator'
import { privacyService } from '@/services/privacy.service'

/** Entra (ou cria a conta, quando vem o nick). Conta nova começa do zero com o mundo de demonstração recém-criado. */
export async function signIn(email: string, nick?: string, delayMs = 700) {
  await new Promise((r) => setTimeout(r, delayMs))
  const isNew = !!nick?.trim()
  const plan = db.account?.plan ?? 'free'
  if (isNew) {
    cancelSims()
    resetPersonal()
    db.me.tag = nick!.trim()
    db.me.games = []
  }
  db.account = { email: email.trim().toLowerCase(), since: Date.now(), onboarded: !isNew, plan }
}

export const authService = {
  signIn,
  signOut() {
    db.account = null
  },
  finishOnboarding() {
    if (db.account) db.account.onboarded = true
  },
  /** Plano em modo demonstração: troca na hora, sem cobrança. */
  setPlan(plan: Plan) {
    if (db.account) db.account.plan = plan
  },
  /** Exclui a conta de demonstração: apaga tudo deste aparelho. */
  deleteAccount: () => privacyService.wipe(),
} satisfies AuthService
