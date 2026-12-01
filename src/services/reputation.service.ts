/** Reputação: experiências em comum, avaliações, médias e selos. */
import { weeklyMinutes } from '@/domain/availability'
import { effectiveStatus, partyEnd } from '@/domain/parties'
import { badgesFor, canReview, scoresError, summarize, visibleComments } from '@/domain/reputation'
import { uid } from '@/domain/hash'
import { ME, fail, ok, type Experience, type Result, type Review, type ReviewCategory, type UserId } from '@/domain/types'
import type { ReputationService } from '@/services/contracts'
import { db } from '@/services/local/db'
import { memberIds } from '@/services/groups.service'
import { peerOf } from '@/services/messages.service'
import { userOf } from '@/services/users.service'

/** O que você e esse jogador já fizeram juntos de verdade (localmente). */
export function experiencesWith(userId: UserId, now = Date.now()): Experience[] {
  const out: Experience[] = []
  for (const p of db.parties) {
    if (effectiveStatus(p, now) === 'finalizada' && p.participants.includes(ME) && p.participants.includes(userId)) {
      out.push({ kind: 'partida', ref: p.id, label: p.title, at: Math.min(now, partyEnd(p).getTime()) })
    }
  }
  if (db.group && memberIds().includes(userId)) out.push({ kind: 'grupo', ref: db.group.id, label: db.group.name, at: db.group.createdAt })
  for (const t of db.teams) {
    if (t.members.some((m) => m.userId === ME) && t.members.some((m) => m.userId === userId)) out.push({ kind: 'time', ref: t.id, label: t.name, at: t.createdAt })
  }
  for (const c of db.conversations) {
    if (!peerOf(c)?.userIds.includes(userId)) continue
    const mine = c.messages.some((m) => m.from === ME)
    const theirs = c.messages.some((m) => m.from === userId)
    if (mine && theirs) out.push({ kind: 'conversa', ref: c.id, label: 'Conversa no FinDuo', at: c.at })
  }
  return out
}

const reviewsOf = (userId: UserId) => db.reviews.filter((r) => r.toId === userId)

export function submit(toId: UserId, scores: Record<ReviewCategory, number>, comment: string, now = Date.now()): Result<Review> {
  if (toId !== ME && !userOf(toId)) return fail('Jogador não encontrado.')
  const allowed = canReview(ME, toId, db.reviews, experiencesWith(toId, now))
  if (!allowed.ok) return allowed
  const err = scoresError(scores)
  if (err) return fail(err)
  if (comment.length > 280) return fail('Comentário com até 280 caracteres.')
  const r: Review = { id: uid('r'), fromId: ME, toId, experience: allowed.value, scores: { ...scores }, comment: comment.trim(), at: now }
  db.reviews.unshift(r)
  return ok(r)
}

export const reputationService = {
  reviewsOf,
  given: () => db.reviews.filter((r) => r.fromId === ME),
  summary: (userId: UserId) => summarize(reviewsOf(userId)),
  badges(userId: UserId) {
    const av = userId === ME ? db.me.availability : userOf(userId)?.availability
    return badgesFor(reviewsOf(userId), av ? weeklyMinutes(av) : 0)
  },
  comments: (userId: UserId) => visibleComments(reviewsOf(userId)),
  experiencesWith,
  canReview: (userId: UserId) => canReview(ME, userId, db.reviews, experiencesWith(userId)),
  submit,
  /** Denunciar uma avaliação recebida: ela sai da média até a moderação (futura) olhar. */
  report(reviewId: string): Result {
    const r = db.reviews.find((x) => x.id === reviewId)
    if (!r) return fail('Avaliação não encontrada.')
    r.reported = true
    return ok(undefined)
  },
} satisfies ReputationService
