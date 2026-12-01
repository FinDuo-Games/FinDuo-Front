/**
 * Real players: deck cards built from synced profiles, swipes, matches and match chat over socket.io.
 * Remote card id = remote user id, so a match conversation has `id = peerId = userId`.
 */
import { reactive } from 'vue'
import type { Socket } from 'socket.io-client'
import { availabilityFromPeriods } from '@/domain/availability'
import { uid } from '@/domain/hash'
import { ME, type Card, type ChatMessage, type Conversation, type DemoUser, type Presence, type Profile, type UserId } from '@/domain/types'
import { hasApi, http, HttpError } from '@/services/http'
import { db } from '@/services/local/db'
import { onSocket, onSynced, remoteUsers, session } from '@/services/remote/sync'

interface RemotePlayer {
  id: string
  username: string
  profile: Partial<Profile>
  presence: { status: Presence; game?: string }
  plus?: boolean
}

interface RemoteMessage {
  id: string
  content: string
  senderId: string
  createdAt: string
  matchId?: string | null
}

interface RemoteMatch {
  id: string
  userAId: string
  userBId: string
  createdAt: string
  user?: { id: string; username: string; avatarUrl?: string | null }
  userA?: { id: string; username: string; avatarUrl?: string | null }
  userB?: { id: string; username: string; avatarUrl?: string | null }
}

export const remote = reactive({
  users: {} as Record<string, DemoUser>,
  cards: [] as Card[],
  loading: false,
  error: '',
})

let socket: Socket | null = null
/** Called when a real match opens (set by messages/discover services to avoid import cycles). */
export const hooks = {
  onMatch: (_userId: UserId, _now: number) => {},
  onMessage: (_conv: Conversation, _msg: ChatMessage) => {},
}

/* ---------- mapping ---------- */

/** Initial-letter avatar for players without a photo. */
function initialAvatar(name: string): string {
  const letter = (name.trim()[0] ?? '?').toUpperCase().replace(/[<>&"']/g, '?')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#2a2440"/><text x="50" y="62" font-size="44" text-anchor="middle" fill="#c9b8ff" font-family="sans-serif">${letter}</text></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

/** Remote profiles are user data: never trust their shape. */
const arr = <T>(v: T[] | undefined): T[] => (Array.isArray(v) ? v : [])

function toDemoUser(p: RemotePlayer): DemoUser {
  const pr = p.profile
  return {
    id: p.id,
    tag: pr.tag || p.username,
    photo: pr.photos?.[0] ?? pr.photo ?? initialAvatar(pr.tag || p.username),
    bio: pr.bio ?? '',
    region: pr.region ?? '',
    platform: pr.platform ?? 'PC',
    mic: pr.mic ?? true,
    vibe: pr.vibe ?? 'Competitivo',
    games: arr(pr.games).filter((g) => g && typeof g.game === 'string'),
    styles: arr(pr.styles),
    goals: arr(pr.goals),
    availability: pr.availability?.week ? { ...pr.availability, exceptions: pr.availability.exceptions ?? [] } : availabilityFromPeriods(arr(pr.schedule)),
    presence: p.presence?.status ?? 'ausente',
    lookingFor: p.presence?.status === 'procurando' ? p.presence.game : undefined,
    ids: {},
    hours: pr.hours ?? {},
    plus: !!p.plus,
    acceptsMessages: 'matches',
    cardId: p.id,
  }
}

function toCard(u: DemoUser, schedule: Profile['schedule'] = []): Card {
  const main = u.games[0] ?? { game: 'valorant', rank: '', role: '' }
  return {
    id: u.id,
    kind: 'player',
    name: u.tag,
    game: main.game,
    size: 2,
    members: [{ id: u.id, tag: u.tag, rank: main.rank ?? '', role: main.role ?? '', photo: u.photo }],
    rank: main.rank ?? '',
    roles: main.role ? [main.role] : [],
    wants: [],
    vibe: u.vibe,
    platform: u.platform,
    mic: u.mic,
    region: u.region,
    schedule,
    bio: u.bio,
    likesYou: false,
    plus: u.plus,
  }
}

/* ---------- deck ---------- */

export async function loadPlayers() {
  if (!hasApi || !session.userId) return
  remote.loading = true
  try {
    const list = await http<RemotePlayer[]>('/sync/players')
    const cards: Card[] = []
    for (const p of list) {
      const u = toDemoUser(p)
      remote.users[u.id] = u
      remoteUsers[u.id] = { id: u.id, username: u.tag, avatarUrl: u.photo }
      cards.push(toCard(u, arr(p.profile.schedule)))
    }
    remote.cards = cards
    remote.error = ''
  } catch (e) {
    remote.error = e instanceof Error ? e.message : String(e)
  } finally {
    remote.loading = false
  }
}

/** Sends the swipe. A mutual like opens the match through `match:new` and the response. */
export async function swipe(userId: UserId, liked: boolean): Promise<'match' | 'ok' | 'limit' | 'error'> {
  try {
    const res = await http<{ matched: boolean; match?: RemoteMatch }>('/discover/swipes', { method: 'POST', json: { targetId: userId, liked } })
    if (res.matched && res.match) await openRemoteMatch(res.match)
    return res.matched ? 'match' : 'ok'
  } catch (e) {
    return e instanceof HttpError && e.status === 429 ? 'limit' : 'error'
  }
}

/* ---------- matches ---------- */

const otherOf = (m: RemoteMatch) => (m.user ? m.user : m.userAId === session.userId ? m.userB : m.userA)
const otherIdOf = (m: RemoteMatch) => (m.userAId === session.userId ? m.userBId : m.userAId)

function toMessage(m: RemoteMessage): ChatMessage {
  return { id: m.id, from: m.senderId === session.userId ? ME : m.senderId, kind: 'text', text: m.content, at: new Date(m.createdAt).getTime(), status: 'entregue' }
}

/** Loads a player that is no longer in the deck (matched). */
export async function ensurePlayer(id: UserId) {
  if (remote.users[id]) return
  try {
    const p = await http<RemotePlayer>(`/sync/players/${id}`)
    const u = toDemoUser(p)
    remote.users[id] = u
    remoteUsers[id] = { id, username: u.tag, avatarUrl: u.photo }
  } catch {
    /* private or deleted: the conversation keeps the generic name */
  }
}

async function openRemoteMatch(m: RemoteMatch) {
  const peerId = otherIdOf(m)
  await ensurePlayer(peerId)
  const other = otherOf(m)
  if (other) remoteUsers[peerId] ??= { id: peerId, username: other.username, avatarUrl: other.avatarUrl }
  let conv = db.conversations.find((c) => c.id === peerId)
  const isNew = !conv
  if (!conv) {
    conv = { id: peerId, kind: 'match', peerId, at: new Date(m.createdAt).getTime(), unread: 0, messages: [], remoteMatchId: m.id }
    db.conversations.unshift(conv)
  } else {
    conv.remoteMatchId = m.id
  }
  remote.cards = remote.cards.filter((c) => c.id !== peerId)
  socket?.emit('room:join', { matchId: m.id })
  if (isNew) hooks.onMatch(peerId, Date.now())
  await loadHistory(conv)
}

async function loadHistory(conv: Conversation) {
  if (!conv.remoteMatchId) return
  try {
    const list = await http<RemoteMessage[]>(`/matches/${conv.remoteMatchId}/messages?limit=50`)
    const known = new Set(conv.messages.map((x) => x.id))
    const fresh = list.reverse().filter((x) => !known.has(x.id)).map(toMessage)
    if (fresh.length) {
      conv.messages = [...conv.messages.filter((x) => x.status !== 'enviando'), ...fresh].sort((a, b) => a.at - b.at)
      conv.at = Math.max(conv.at, fresh[fresh.length - 1].at)
    }
  } catch {
    /* match removed on the other side */
  }
}

export async function loadMatches() {
  if (!hasApi || !session.userId) return
  const list = await http<RemoteMatch[]>('/matches').catch(() => [] as RemoteMatch[])
  const ids = new Set(list.map((m) => m.id))
  /* drop conversations whose match no longer exists */
  db.conversations = db.conversations.filter((c) => !c.remoteMatchId || ids.has(c.remoteMatchId))
  await Promise.all(list.map(openRemoteMatch))
}

export async function sendRemote(conv: Conversation, msg: ChatMessage) {
  try {
    const saved = await http<RemoteMessage>(`/matches/${conv.remoteMatchId}/messages`, { method: 'POST', json: { content: msg.text } })
    const m = conv.messages.find((x) => x.id === msg.id)
    if (m) Object.assign(m, { id: saved.id, status: 'enviada', at: new Date(saved.createdAt).getTime() })
  } catch {
    const m = conv.messages.find((x) => x.id === msg.id)
    if (m) m.status = 'falhou'
  }
}

export function markRemoteRead(conv: Conversation) {
  if (conv.remoteMatchId) socket?.emit('message:read', { matchId: conv.remoteMatchId })
}

export async function unmatchRemote(conv: Conversation) {
  if (conv.remoteMatchId) await http(`/matches/${conv.remoteMatchId}`, { method: 'DELETE' }).catch(() => undefined)
}

export async function deleteRemoteAccount() {
  await http('/users/me', { method: 'DELETE' })
}

export const localMessageId = () => uid('m')

/* ---------- wiring ---------- */

onSynced(async () => {
  await Promise.all([loadPlayers(), loadMatches()])
})

onSocket((s) => {
  socket = s
  s.on('connect', () => {
    for (const c of db.conversations) if (c.remoteMatchId) s.emit('room:join', { matchId: c.remoteMatchId })
  })
  s.on('match:new', (m: RemoteMatch) => void openRemoteMatch(m))
  s.on('message:removed', ({ id, matchId }: { id: string; matchId: string }) => {
    const conv = db.conversations.find((c) => c.remoteMatchId === matchId)
    if (conv) conv.messages = conv.messages.filter((m) => m.id !== id)
  })
  s.on('match:removed', ({ matchId }: { matchId: string }) => {
    db.conversations = db.conversations.filter((c) => c.remoteMatchId !== matchId)
  })
  s.on('message:new', (m: RemoteMessage) => {
    if (m.senderId === session.userId || !m.matchId) return
    const conv = db.conversations.find((c) => c.remoteMatchId === m.matchId)
    if (!conv || conv.messages.some((x) => x.id === m.id)) return
    const msg = toMessage(m)
    conv.messages.push(msg)
    conv.at = msg.at
    hooks.onMessage(conv, msg)
  })
})
