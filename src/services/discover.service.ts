/** Deck: quem aparece, em que ordem, e o que acontece ao curtir ou passar. */
import { excluded, passesFilters, rankDeck, type DeckEntry, type DeckFilters } from '@/domain/deck'
import type { Card, Decision } from '@/domain/types'
import type { DiscoverService } from '@/services/contracts'
import { CARDS } from '@/mocks/cards'
import { db } from '@/services/local/db'
import { cancelSims } from '@/services/local/simulator'
import { openMatchConversation } from '@/services/messages.service'
import { notify } from '@/services/notifications.service'
import { cardById, compatWithCard, matchableOfCard } from '@/services/users.service'
import { remote, swipe as remoteSwipe } from '@/services/remote/players'
import { isRemoteId } from '@/services/remote/sync'

const matchedIds = () => new Set(db.conversations.filter((c) => c.kind === 'match').map((c) => c.peerId))

/** Deck ordenado por compatibilidade, sem repetidos, sem bloqueados, diversificado por jogo. */
export function deck(filters: DeckFilters = {}): DeckEntry[] {
  const ctx = { decided: new Set(Object.keys(db.decisions)), matched: matchedIds(), blocked: new Set(db.blocked) }
  const entries: DeckEntry[] = []
  for (const card of [...remote.cards, ...CARDS]) {
    if (excluded(card, ctx)) continue
    const matchable = matchableOfCard(card)
    if (!passesFilters(card, matchable, filters)) continue
    entries.push({ card, matchable, compat: compatWithCard(card, filters.game ?? card.game) })
  }
  return rankDeck(entries)
}

/** Grava a decisão. Devolve o card se deu match (curtiu quem já tinha curtido você). */
export function decide(card: Card, decision: Decision, now = Date.now()): Card | null {
  db.decisions[card.id] = decision
  db.history.push(card.id)
  if (isRemoteId(card.id)) {
    void remoteSwipe(card.id, decision === 'like').then((r) => {
      if (r === 'limit') notify('matches', 'Limite diário de swipes', 'Você chegou ao limite de hoje. Volte amanhã ou assine o Plus.', { now: Date.now() })
    })
    return null
  }
  if (decision === 'like' && card.likesYou && !matchedIds().has(card.id)) {
    openMatchConversation(card.id, now)
    notify('matches', 'Deu match!', `${card.name} também quer jogar com você.`, { link: `/matches/${card.id}`, actorId: card.members[0]?.id, now })
    return card
  }
  return null
}

/** Desfaz a última escolha. Um match ainda sem conversa sua some junto. */
export function undo(): string | null {
  const id = db.history.pop()
  if (!id) return null
  delete db.decisions[id]
  const conv = db.conversations.find((c) => c.id === id)
  if (conv && !conv.messages.some((m) => m.from === 'me')) {
    db.conversations = db.conversations.filter((c) => c.id !== id)
    cancelSims((j) => j.payload.convId === id)
  }
  return id
}

/** Plus: tira a decisão de um card específico do histórico (ele volta pro deck). */
export function revisit(cardId: string): boolean {
  if (!(cardId in db.decisions) || db.conversations.some((c) => c.peerId === cardId)) return false
  delete db.decisions[cardId]
  db.history = db.history.filter((id) => id !== cardId)
  return true
}

/** Devolve pro deck quem você passou (matches ficam). */
export function resetSkipped() {
  const keep = matchedIds()
  for (const id of Object.keys(db.decisions)) if (!keep.has(id) && db.decisions[id] === 'pass') delete db.decisions[id]
  db.history = db.history.filter((id) => id in db.decisions)
}

export const discoverService = {
  deck,
  decide,
  undo,
  revisit,
  resetSkipped,
  /** Quem curtiu você e espera resposta (grátis pra todo mundo). */
  likedYou: () => CARDS.filter((c) => c.likesYou && !db.decisions[c.id] && !matchedIds().has(c.id) && !c.members.some((m) => db.blocked.includes(m.id))),
  /** Histórico do deck, do mais recente pro mais antigo. */
  seen: () => [...db.history].reverse().map((id) => ({ card: cardById(id), decision: db.decisions[id] })).filter((x): x is { card: Card; decision: Decision } => !!x.card && !!x.decision),
} satisfies DiscoverService
