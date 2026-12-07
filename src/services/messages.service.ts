/**
 * Conversas (matches e diretas). Envio local com estados (enviando → enviada → entregue → lida).
 * Respostas de jogadores de demonstração vêm do simulador, marcadas como simulação e desligáveis.
 */
import { maskProfanity } from '@/shared/lib/profanity'
import { reactive } from 'vue'
import { hash, pickBy, uid } from '@/domain/hash'
import { ME, fail, ok, type ChatMessage, type Conversation, type MessageKind, type Result, type UserId } from '@/domain/types'
import type { MessagesService } from '@/services/contracts'
import { OPENERS, REPLIES } from '@/mocks/world'
import { db } from '@/services/local/db'
import { clock, onSim, pending, schedule } from '@/services/local/simulator'
import { notify } from '@/services/notifications.service'
import { cardById, isBlocked, isMatched, nameOf, photoOf, presenceOf, userOf } from '@/services/users.service'
import { hooks as remoteHooks, markRemoteRead, sendRemote } from '@/services/remote/players'
import { isRemoteId } from '@/services/remote/sync'

/** Conversa aberta na tela agora (mensagem que chega nela já entra como lida). */
export const chatView = reactive({ active: null as string | null })

export const dmId = (userId: UserId) => `dm-${userId}`

export function conversationOf(id: string) {
  return db.conversations.find((c) => c.id === id)
}

/** Quem está do outro lado da conversa. */
export function peerOf(conv: Pick<Conversation, 'kind' | 'peerId'>) {
  if (conv.kind === 'match') {
    const card = cardById(conv.peerId)
    if (!card) return null
    return {
      name: card.name,
      photo: card.members[0]?.photo,
      userIds: card.members.map((m) => m.id),
      game: card.game,
      subtitle: card.kind === 'group' ? `Grupo · ${card.members.length} jogadores` : card.rank,
      profileId: card.kind === 'player' ? card.members[0]?.id : undefined,
      card,
    }
  }
  const u = userOf(conv.peerId)
  if (!u) return null
  return { name: u.tag, photo: u.photo, userIds: [u.id], game: u.games[0]?.game, subtitle: u.games[0]?.rank ?? '', profileId: u.id, card: undefined }
}

const blockedConv = (c: Conversation) => (peerOf(c)?.userIds ?? []).some(isBlocked)

/** Quem responde numa conversa: o jogador, ou um membro do grupo (fixo por hash). */
function responder(c: Conversation): UserId | null {
  const ids = peerOf(c)?.userIds ?? []
  return ids.length ? ids[hash(c.id) % ids.length] : null
}

function push(c: Conversation, msg: ChatMessage) {
  c.messages.push(msg)
  c.at = msg.at
}

/** Abre a conversa de um match novo, com a primeira mensagem (simulada) do outro lado. */
export function openMatchConversation(cardId: string, now = Date.now()): Conversation {
  const existing = conversationOf(cardId)
  if (existing) return existing
  const card = cardById(cardId)
  const conv: Conversation = { id: cardId, kind: 'match', peerId: cardId, at: now, unread: 1, messages: [] }
  if (card) {
    push(conv, { id: uid('m'), from: card.members[0].id, kind: 'text', text: pickBy(OPENERS, cardId), at: now, status: 'entregue', simulated: true })
  }
  db.conversations.unshift(conv)
  return conv
}

function receive(c: Conversation, from: UserId, text: string, now: number) {
  push(c, { id: uid('m'), from, kind: 'text', text, at: now, status: 'entregue', simulated: true })
  if (chatView.active === c.id) return
  c.unread += 1
  notify('mensagens', nameOf(from), text, { link: `/matches/${c.id}`, actorId: from, simulated: true, now })
}

/* ---------- simulador ---------- */

onSim('msg-deliver', ({ convId }) => {
  const c = conversationOf(convId)
  for (const m of c?.messages ?? []) if (m.from === ME && (m.status === 'enviando' || m.status === 'enviada')) m.status = 'entregue'
})

onSim('msg-reply', ({ convId }, now) => {
  const c = conversationOf(convId)
  if (!c || blockedConv(c)) return
  const who = responder(c)
  if (!who) return
  for (const m of c.messages) if (m.from === ME) m.status = 'lida'
  const mine = c.messages.filter((m) => m.from === ME)
  const last = mine[mine.length - 1]
  const text = last?.kind === 'party' ? 'Show! Vou ver a partida que você mandou.' : pickBy(REPLIES, `${c.id}:${mine.length}`)
  receive(c, who, text, now)
})

/* ---------- serviço ---------- */

export interface SendInput {
  kind?: MessageKind
  text: string
  mediaId?: string
  ref?: string
}

const URL_RE = /\bhttps?:\/\/[^\s<>"]+/i

export function send(convId: string, input: SendInput, now = Date.now()): Result<ChatMessage> {
  const c = conversationOf(convId)
  if (!c) return fail('Conversa não encontrada.')
  const peer = peerOf(c)
  if (peer?.userIds.some(isBlocked)) return fail('Você bloqueou esse jogador. Desbloqueie pra conversar.')
  const text = maskProfanity(input.text.trim())
  let kind: MessageKind = input.kind ?? 'text'
  if (kind === 'text' && !text) return fail('Escreva uma mensagem.')
  if (text.length > 500) return fail('Use até 500 caracteres.')
  if (kind === 'image' && !input.mediaId) return fail('Imagem não encontrada.')
  if (kind === 'text' && URL_RE.test(text)) kind = 'link'
  if (c.remoteMatchId) {
    if (kind === 'image') return fail('Imagens ainda não vão para jogadores reais.')
    const rmsg: ChatMessage = { id: uid('m'), from: ME, kind, text, at: now, status: 'enviando', ref: input.ref ?? (kind === 'link' ? text.match(URL_RE)?.[0] : undefined) }
    push(c, rmsg)
    void sendRemote(c, rmsg)
    return ok(rmsg)
  }
  const msg: ChatMessage = { id: uid('m'), from: ME, kind, text, at: now, status: 'enviando', mediaId: input.mediaId, ref: input.ref ?? (kind === 'link' ? text.match(URL_RE)?.[0] : undefined) }
  push(c, msg)
  /* "enviada" = gravada localmente; entregue e lida dependem do outro lado (simulado) */
  setTimeout(() => {
    const m = c.messages.find((x) => x.id === msg.id)
    if (m?.status === 'enviando') m.status = 'enviada'
  }, 350)
  const who = responder(c)
  const reachable = who && presenceOf(who) !== 'indisponivel'
  if (reachable) schedule('msg-deliver', { convId }, 1000, now)
  if (reachable && presenceOf(who) !== 'ausente' && !pending('msg-reply', (p) => p.convId === convId).length) {
    schedule('msg-reply', { convId }, 2600 + (hash(msg.id) % 1400), now)
  }
  return ok(msg)
}

/** Conversa direta com um jogador (respeita bloqueio e a privacidade dele). */
export function startDm(userId: UserId, now = Date.now()): Result<string> {
  const u = userOf(userId)
  if (!u) return fail('Jogador não encontrado.')
  if (isBlocked(userId)) return fail('Você bloqueou esse jogador.')
  if (isRemoteId(userId)) {
    const real = db.conversations.find((c) => c.remoteMatchId && c.peerId === userId)
    return real ? ok(real.id) : fail(`Dê match com ${u.tag} pra conversar.`)
  }
  const matchCard = db.conversations.find((c) => c.kind === 'match' && cardById(c.peerId)?.members.some((m) => m.id === userId))
  if (matchCard) return ok(matchCard.id)
  if (u.acceptsMessages === 'matches' && !isMatched(userId)) return fail(`${u.tag} só aceita mensagens de matches.`)
  const id = dmId(userId)
  if (!conversationOf(id)) db.conversations.unshift({ id, kind: 'dm', peerId: userId, at: now, unread: 0, messages: [] })
  return ok(id)
}

export const messagesService = {
  list: () => [...db.conversations].filter((c) => !blockedConv(c)).sort((a, b) => b.at - a.at),
  get: conversationOf,
  peerOf,
  send,
  startDm,
  markRead(convId: string) {
    const c = conversationOf(convId)
    if (c) c.unread = 0
    if (c?.remoteMatchId) markRemoteRead(c)
  },
  isTyping: (convId: string) => pending('msg-reply', (p) => p.convId === convId).some((j) => j.due - clock.now <= 2200),
  unreadTotal: () => db.conversations.filter((c) => !blockedConv(c)).reduce((n, c) => n + c.unread, 0),
  photoOf,
  reportMessage(convId: string, msgId: string) {
    const m = conversationOf(convId)?.messages.find((x) => x.id === msgId)
    if (m) m.reported = true
  },
} satisfies MessagesService

/* real players: match opened and incoming messages */
remoteHooks.onMatch = (userId, now) => {
  notify('matches', 'Deu match!', `${nameOf(userId)} também quer jogar com você.`, { link: `/matches/${userId}`, actorId: userId, now })
}
remoteHooks.onMessage = (c, msg) => {
  if (chatView.active === c.id) return
  c.unread += 1
  notify('mensagens', nameOf(msg.from), msg.text, { link: `/matches/${c.id}`, actorId: msg.from, now: msg.at })
}
