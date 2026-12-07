/** Jogadores: quem é quem, compatibilidade, favoritos e status. */
import { availabilityFromPeriods } from '@/domain/availability'
import { compatibility, type Compatibility, type Matchable } from '@/domain/compatibility'
import { ME, type Card, type DemoUser, type Presence, type UserId } from '@/domain/types'
import type { UsersService } from '@/services/contracts'
import { CARDS } from '@/mocks/cards'
import { CARD_OF_USER, USERS, USER_BY_ID } from '@/mocks/users'
import { db } from '@/services/local/db'
import { ensureUser, isRemoteId, remoteUsers } from '@/services/remote/sync'
import { remote } from '@/services/remote/players'

const PRESENCE_ORDER: Presence[] = ['procurando', 'online', 'em-partida', 'ausente', 'indisponivel']

export const userOf = (id: UserId): DemoUser | undefined => USER_BY_ID.get(id) ?? remote.users[id]
export const cardById = (id: string): Card | undefined => CARDS.find((c) => c.id === id) ?? remote.cards.find((c) => c.id === id) ?? remoteCardOf(id)

/** Card for a real player that already left the deck (matched or decided). */
function remoteCardOf(id: string): Card | undefined {
  const u = remote.users[id]
  if (!u) return undefined
  const g = u.games[0]
  return {
    id, kind: 'player', name: u.tag, game: g?.game ?? 'valorant', size: 2,
    members: [{ id, tag: u.tag, rank: g?.rank ?? '', role: g?.role ?? '', photo: u.photo }],
    rank: g?.rank ?? '', roles: g?.role ? [g.role] : [], wants: [], vibe: u.vibe, platform: u.platform,
    mic: u.mic, region: u.region, schedule: [], bio: u.bio, likesYou: false, plus: u.plus,
  }
}

export function nameOf(id: UserId): string {
  if (id === ME) return db.me.tag || 'Você'
  if (isRemoteId(id)) {
    void ensureUser(id)
    return remoteUsers[id]?.username ?? 'Jogador'
  }
  return userOf(id)?.tag ?? 'Jogador'
}
export function photoOf(id: UserId): string | undefined {
  if (isRemoteId(id)) return remoteUsers[id]?.avatarUrl ?? undefined
  return id === ME ? db.me.photo : userOf(id)?.photo
}

export function presenceOf(id: UserId): Presence {
  if (id === ME) return db.presence.status
  return userOf(id)?.presence ?? 'ausente'
}

export function myMatchable(): Matchable {
  const m = db.me
  return { games: m.games, platform: m.platform, mic: m.mic, vibe: m.vibe, styles: m.styles, goals: m.goals, availability: m.availability, presence: db.presence.status }
}

export function matchableOfUser(u: DemoUser): Matchable {
  const card = u.cardId ? cardById(u.cardId) : undefined
  return { games: u.games, platform: u.platform, mic: u.mic, vibe: u.vibe, styles: u.styles, goals: u.goals, availability: u.availability, presence: u.presence, wants: card?.wants }
}

/** Grupo vira um "jogador" só: soma estilos e objetivos dos membros e usa o melhor status. */
export function matchableOfCard(card: Card): Matchable {
  const users = card.members.map((m) => userOf(m.id)).filter((u): u is DemoUser => !!u)
  if (card.kind === 'player' && users[0]) return { ...matchableOfUser(users[0]), wants: card.wants }
  const presence = PRESENCE_ORDER.find((p) => users.some((u) => u.presence === p))
  return {
    games: [{ game: card.game, rank: card.rank, role: card.roles[0] ?? '' }],
    platform: card.platform,
    mic: card.mic,
    vibe: card.vibe,
    styles: [...new Set(users.flatMap((u) => u.styles))],
    goals: [...new Set(users.flatMap((u) => u.goals))],
    availability: availabilityFromPeriods(card.schedule),
    presence,
    wants: card.wants,
  }
}

export const compatWithUser = (id: UserId, focusGame?: string): Compatibility | null => {
  const u = userOf(id)
  return u ? compatibility(myMatchable(), matchableOfUser(u), { focusGame }) : null
}
export const compatWithCard = (card: Card, focusGame?: string): Compatibility => compatibility(myMatchable(), matchableOfCard(card), { focusGame })

/** Tem match com o card desse jogador (ou com o grupo dele)? */
export function isMatched(id: UserId): boolean {
  const cardId = CARD_OF_USER.get(id)
  return !!cardId && db.conversations.some((c) => c.kind === 'match' && c.peerId === cardId)
}

export const isBlocked = (id: UserId) => db.blocked.includes(id)

export const usersService = {
  all: () => USERS,
  get: userOf,
  nameOf,
  photoOf,
  presenceOf,
  compatWithUser,
  compatWithCard,
  isMatched,
  isFavorite: (id: UserId) => db.favorites.includes(id),
  toggleFavorite(id: UserId) {
    if (db.favorites.includes(id)) db.favorites = db.favorites.filter((x) => x !== id)
    else db.favorites.push(id)
    return db.favorites.includes(id)
  },
} satisfies UsersService
