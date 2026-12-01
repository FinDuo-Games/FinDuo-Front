/** Filtros, exclusões e ordem do deck. Regras puras: quem chama entrega os cards e o contexto. */
import { rankInRange, type GroupSize, type Platform, type Schedule } from '@/domain/games'
import { periodsOf } from '@/domain/availability'
import type { Card, Goal, PlayStyle, UserId } from '@/domain/types'
import type { Compatibility, Matchable } from '@/domain/compatibility'

export interface DeckFilters {
  game?: string
  size?: GroupSize
  kind?: Card['kind']
  platform?: Platform
  mic?: boolean
  rankMin?: string
  rankMax?: string
  role?: string
  period?: Schedule
  goal?: Goal
  style?: PlayStyle
  /** Só quem está online ou procurando agora. */
  now?: boolean
}

/** Filtros que pedem Plus. Os demais são grátis. */
export const ADVANCED_FILTERS = ['rankMin', 'rankMax', 'role', 'period', 'goal', 'style', 'now'] as const satisfies readonly (keyof DeckFilters)[]

export interface DeckEntry {
  card: Card
  matchable: Matchable
  compat: Compatibility
}

export function countFilters(f: DeckFilters): number {
  return Object.entries(f).filter(([, v]) => v !== undefined && v !== '').length - (f.rankMin && f.rankMax ? 1 : 0)
}

export function passesFilters(card: Card, m: Matchable, f: DeckFilters): boolean {
  if (f.game && card.game !== f.game) return false
  if (f.size && card.size !== f.size) return false
  if (f.kind && card.kind !== f.kind) return false
  if (f.platform && card.platform !== f.platform) return false
  if (f.mic !== undefined && card.mic !== f.mic) return false
  if ((f.rankMin || f.rankMax) && !rankInRange(card.game, card.rank, f.rankMin, f.rankMax)) return false
  if (f.role && !card.roles.includes(f.role) && !card.wants.includes(f.role)) return false
  if (f.period && !card.schedule.includes(f.period) && !periodsOf(m.availability).includes(f.period)) return false
  if (f.goal && !m.goals.includes(f.goal)) return false
  if (f.style && !m.styles.includes(f.style)) return false
  if (f.now && m.presence !== 'online' && m.presence !== 'procurando') return false
  return true
}

/** Cards que nunca entram no deck: já decididos, já viraram match ou com alguém bloqueado. */
export function excluded(card: Card, ctx: { decided: Set<string>; matched: Set<string>; blocked: Set<UserId> }): boolean {
  return ctx.decided.has(card.id) || ctx.matched.has(card.id) || card.members.some((p) => ctx.blocked.has(p.id))
}

const PRESENCE_RANK = { procurando: 0, online: 1, 'em-partida': 2, ausente: 3, indisponivel: 4 } as const

/**
 * Ordena por compatibilidade (que já pesa quem está disponível), desempata por disponibilidade e id,
 * e diversifica: evita dois cards seguidos do mesmo jogo quando há outro bom (até `window` pontos abaixo).
 */
export function rankDeck(entries: DeckEntry[], window = 8): DeckEntry[] {
  const sorted = [...entries].sort(
    (a, b) =>
      b.compat.score - a.compat.score ||
      PRESENCE_RANK[a.matchable.presence ?? 'ausente'] - PRESENCE_RANK[b.matchable.presence ?? 'ausente'] ||
      a.card.id.localeCompare(b.card.id, 'en', { numeric: true }),
  )
  const out: DeckEntry[] = []
  while (sorted.length) {
    const prev = out[out.length - 1]
    let i = 0
    if (prev && sorted[0].card.game === prev.card.game) {
      const alt = sorted.findIndex((e) => e.card.game !== prev.card.game && sorted[0].compat.score - e.compat.score <= window)
      if (alt > 0) i = alt
    }
    out.push(sorted.splice(i, 1)[0])
  }
  return out
}
