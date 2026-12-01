/** Ajuda dos testes: mundo de demonstração limpo, relógio fixo e conta logada. */
import { vi } from 'vitest'
import { db, freshState, replaceDb } from '@/services/local/db'
import { runDue } from '@/services/local/simulator'
import type { Plan } from '@/domain/types'

/** Domingo, 29/11/2026 12:00 no fuso local. */
export const NOW = new Date(2026, 10, 29, 12, 0).getTime()

export function resetWorld(plan: Plan = 'free') {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  replaceDb(freshState(NOW))
  db.account = { email: 'teste@finduo.app', since: NOW, onboarded: true, plan }
  db.me.tag = 'tester'
}

/** Avança o relógio e roda o que o simulador tinha agendado. */
export function advance(ms: number) {
  vi.advanceTimersByTime(ms)
  return runDue(Date.now())
}
