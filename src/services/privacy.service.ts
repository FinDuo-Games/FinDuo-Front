/**
 * Privacidade e moderação no front: bloquear, denunciar, quem pode chegar até você e dados locais.
 * A segurança de verdade (impedir no servidor) depende do back. Aqui as regras moldam a experiência.
 */
import { uid } from '@/domain/hash'
import { fail, ok, type PrivacySettings, type Report, type ReportTarget, type Result, type UserId } from '@/domain/types'
import type { PrivacyService } from '@/services/contracts'
import { db, resetDemo, saveNow, wipeAll } from '@/services/local/db'
import { clearMedia } from '@/services/local/media'
import { cancelSims } from '@/services/local/simulator'
import { userOf } from '@/services/users.service'

export function update(patch: Partial<PrivacySettings>) {
  Object.assign(db.privacy, patch)
  if (patch.simulations === false) cancelSims()
}

export function block(userId: UserId): Result {
  if (!userOf(userId)) return fail('Jogador não encontrado.')
  if (!db.blocked.includes(userId)) db.blocked.push(userId)
  db.favorites = db.favorites.filter((x) => x !== userId)
  cancelSims((j) => j.payload.userId === userId)
  return ok(undefined)
}

export function unblock(userId: UserId) {
  db.blocked = db.blocked.filter((x) => x !== userId)
}

export function report(target: ReportTarget, targetId: string, reason: string, details: string, context?: string, now = Date.now()): Result<Report> {
  if (!reason) return fail('Escolha um motivo.')
  if (details.length > 500) return fail('Detalhes com até 500 caracteres.')
  if (db.reports.some((r) => r.target === target && r.targetId === targetId)) return fail('Você já denunciou isso. A gente avisa quando a moderação existir.')
  const r: Report = { id: uid('rep'), target, targetId, context, reason, details: details.trim(), at: now, status: 'enviada' }
  db.reports.unshift(r)
  return ok(r)
}

/** JSON com tudo que o app guardou neste aparelho (sem as imagens do IndexedDB). */
export function exportData(): string {
  saveNow()
  return JSON.stringify(db, null, 2)
}

export const privacyService = {
  settings: () => db.privacy,
  update,
  block,
  unblock,
  isBlocked: (userId: UserId) => db.blocked.includes(userId),
  blocked: () => db.blocked,
  report,
  reports: () => db.reports,
  exportData,
  restoreDemo: () => resetDemo(),
  async wipe() {
    wipeAll()
    await clearMedia()
  },
} satisfies PrivacyService
