/** Reputação: quem pode avaliar quem, médias, selos e o que fica visível. */
import { REVIEW_CATEGORIES, fail, ok, type Experience, type Result, type Review, type ReviewCategory, type UserId } from '@/domain/types'

export interface ReputationSummary {
  count: number
  overall: number
  byCategory: Record<ReviewCategory, number>
}

const round1 = (n: number) => Math.round(n * 10) / 10

export const reviewAverage = (r: Pick<Review, 'scores'>) => REVIEW_CATEGORIES.reduce((n, c) => n + r.scores[c], 0) / REVIEW_CATEGORIES.length

/** Média geral e por categoria. Avaliações denunciadas ficam de fora até a moderação (futura) decidir. */
export function summarize(reviews: Review[]): ReputationSummary {
  const valid = reviews.filter((r) => !r.reported)
  const byCategory = Object.fromEntries(
    REVIEW_CATEGORIES.map((c) => [c, valid.length ? round1(valid.reduce((n, r) => n + r.scores[c], 0) / valid.length) : 0]),
  ) as Record<ReviewCategory, number>
  const overall = valid.length ? round1(valid.reduce((n, r) => n + reviewAverage(r), 0) / valid.length) : 0
  return { count: valid.length, overall, byCategory }
}

export interface Badge {
  id: string
  label: string
  text: string
}

export const BADGES: (Badge & { earned: (s: ReputationSummary, ctx: { weeklyMinutes: number }) => boolean })[] = [
  { id: 'confiavel', label: 'Parceiro confiável', text: 'Aparece no horário combinado.', earned: (s) => s.byCategory.compromisso >= 4.5 },
  { id: 'comunicacao', label: 'Boa comunicação', text: 'Call clara e na hora certa.', earned: (s) => s.byCategory.comunicacao >= 4.5 },
  { id: 'equipe', label: 'Espírito de equipe', text: 'Joga pelo time, não pela kill.', earned: (s) => s.byCategory.equipe >= 4.5 },
  { id: 'saudavel', label: 'Competitivo saudável', text: 'Quer ganhar sem perder o respeito.', earned: (s) => s.byCategory.respeito >= 4.5 && s.byCategory.comportamento >= 4.5 },
  { id: 'disponivel', label: 'Sempre disponível', text: 'Agenda cheia de horários livres.', earned: (s, ctx) => ctx.weeklyMinutes >= 15 * 60 && s.byCategory.compromisso >= 4 },
]

/** Selos exigem pelo menos 3 avaliações válidas. */
export function badgesFor(reviews: Review[], weeklyMinutes: number): Badge[] {
  const s = summarize(reviews)
  if (s.count < 3) return []
  return BADGES.filter((b) => b.earned(s, { weeklyMinutes })).map(({ id, label, text }) => ({ id, label, text }))
}

/** Média abaixo de 3: o comentário não aparece pros outros (só conta na média). */
export const isNegative = (r: Review) => reviewAverage(r) < 3

/** Comentários que podem aparecer no perfil e quantos ficaram escondidos. */
export function visibleComments(reviews: Review[]) {
  const withText = reviews.filter((r) => r.comment.trim() && !r.reported)
  const shown = withText.filter((r) => !isNegative(r)).sort((a, b) => b.at - a.at)
  return { shown, hidden: withText.length - shown.length }
}

/**
 * Pode avaliar? Precisa: não ser você mesmo, não ter avaliado essa pessoa antes
 * e ter uma experiência em comum (partida finalizada, grupo, time ou conversa de verdade).
 */
export function canReview(fromId: UserId, toId: UserId, existing: Review[], experiences: Experience[]): Result<Experience> {
  if (fromId === toId) return fail('Você não pode se avaliar.')
  if (existing.some((r) => r.fromId === fromId && r.toId === toId)) return fail('Você já avaliou esse jogador.')
  const latest = [...experiences].sort((a, b) => b.at - a.at)[0]
  if (!latest) return fail('Jogue junto primeiro: uma partida finalizada, um grupo, um time ou uma conversa.')
  return ok(latest)
}

export function scoresError(scores: Partial<Record<ReviewCategory, number>>): string | null {
  for (const c of REVIEW_CATEGORIES) {
    const v = scores[c]
    if (!v || v < 1 || v > 5 || !Number.isInteger(v)) return 'Dê uma nota de 1 a 5 em todas as categorias.'
  }
  return null
}
