/** Grupo (lobby): vagas, líder, moderadores, pedidos, histórico, chat e convite por link (simulado). */
import { rankInRange, type GroupSize, type Vibe } from '@/domain/games'
import { hash, pickBy, uid } from '@/domain/hash'
import { ME, fail, ok, type Card, type Group, type GroupEvent, type GroupGoal, type Result, type UserId } from '@/domain/types'
import type { GroupsService } from '@/services/contracts'
import { CARDS } from '@/mocks/cards'
import { GROUP_REPLIES } from '@/mocks/world'
import { db } from '@/services/local/db'
import { onSim, pending, schedule } from '@/services/local/simulator'
import { notify } from '@/services/notifications.service'
import { cardById, nameOf } from '@/services/users.service'

export interface GroupDraft {
  name: string
  game: string
  size: GroupSize
  vibe: Vibe
  note: string
  goal: GroupGoal
  visibility: Group['visibility']
  rankMin?: string
  rankMax?: string
}

const g = () => db.group
const log = (group: Group, type: GroupEvent['type'], text: string, who?: string) => group.history.unshift({ at: Date.now(), type, text, who })

/** Vagas que um card ocupa: jogador = 1, grupo = seus membros. */
export const seatsOf = (cardId: string) => cardById(cardId)?.members.length ?? 1
export const seatsTaken = () => (g() ? 1 + g()!.invited.reduce((n, id) => n + seatsOf(id), 0) : 0)
/** Jogadores (ids) que estão no grupo, você incluso. */
export const memberIds = (): UserId[] => (g() ? [ME, ...g()!.invited.flatMap((id) => cardById(id)?.members.map((m) => m.id) ?? [])] : [])

export const isLeader = () => g()?.leaderId === ME
export const canManage = () => !!g() && (g()!.leaderId === ME || g()!.moderators.includes(ME))

const matchedIds = () => new Set(db.conversations.filter((c) => c.kind === 'match').map((c) => c.peerId))

/** Pedidos pra entrar (mock: jogadores do mesmo jogo que ainda não são matches). Plus primeiro. */
export function requests(): (Card & { fitsRank: boolean })[] {
  const l = g()
  if (!l) return []
  const matched = matchedIds()
  return CARDS.filter(
    (c) => c.kind === 'player' && c.game === l.game && !l.invited.includes(c.id) && !l.declined.includes(c.id) && !matched.has(c.id) && !c.members.some((m) => db.blocked.includes(m.id)),
  )
    .map((c) => ({ ...c, fitsRank: rankInRange(c.game, c.rank, l.rankMin, l.rankMax) }))
    .sort((a, b) => Number(!!b.plus) - Number(!!a.plus) || Number(b.fitsRank) - Number(a.fitsRank))
}

export function open(d: GroupDraft, now = Date.now()): Result<Group> {
  if (g()) return fail('Você já tem um grupo aberto.')
  if (d.name.trim().length > 40) return fail('Nome com até 40 caracteres.')
  db.group = {
    id: uid('g'), name: d.name.trim() || 'Meu grupo', game: d.game, size: d.size, vibe: d.vibe, note: d.note.trim(), goal: d.goal,
    visibility: d.visibility, rankMin: d.rankMin || undefined, rankMax: d.rankMax || undefined,
    leaderId: ME, moderators: [], invited: [], declined: [], inviteCode: uid('').slice(-6).toUpperCase(),
    history: [{ at: now, type: 'criado', text: 'Grupo criado' }], messages: [], createdAt: now,
  }
  return ok(db.group)
}

export function update(d: Partial<GroupDraft>): Result<Group> {
  const l = g()
  if (!l) return fail('Sem grupo aberto.')
  if (!canManage()) return fail('Só líder e moderadores editam o grupo.')
  if (d.size && d.size < seatsTaken()) return fail('Tire alguém antes de diminuir o grupo.')
  Object.assign(l, { ...d, name: d.name?.trim() || l.name, note: d.note?.trim() ?? l.note, rankMin: d.rankMin || undefined, rankMax: d.rankMax || undefined })
  log(l, 'editado', 'Configurações do grupo atualizadas')
  return ok(l)
}

export function invite(cardId: string): Result {
  const l = g()
  const card = cardById(cardId)
  if (!l || !card) return fail('Sem grupo aberto.')
  if (!canManage()) return fail('Só líder e moderadores chamam gente.')
  if (l.invited.includes(cardId)) return fail(`${card.name} já está no grupo.`)
  if (seatsTaken() + seatsOf(cardId) > l.size) return fail('Não cabe no grupo.')
  l.invited.push(cardId)
  log(l, 'entrou', `${card.name} entrou no grupo`, cardId)
  notify('grupos', 'Grupo', `${card.name} entrou no ${l.name}.`, { link: '/grupo' })
  return ok(undefined)
}

export function uninvite(cardId: string): Result {
  const l = g()
  if (!l || !l.invited.includes(cardId)) return fail('Essa pessoa não está no grupo.')
  if (!canManage()) return fail('Só líder e moderadores tiram gente.')
  const card = cardById(cardId)
  if (card?.members.some((m) => m.id === l.leaderId)) return fail('Não dá pra tirar o líder.')
  l.invited = l.invited.filter((id) => id !== cardId)
  l.moderators = l.moderators.filter((id) => !card?.members.some((m) => m.id === id))
  log(l, 'removido', `${card?.name ?? 'Jogador'} saiu do grupo`, cardId)
  return ok(undefined)
}

export function declineRequest(cardId: string) {
  const l = g()
  if (l && !l.declined.includes(cardId)) l.declined.push(cardId)
}

export function transferLeadership(userId: UserId): Result {
  const l = g()
  if (!l) return fail('Sem grupo aberto.')
  if (l.leaderId !== ME) return fail('Só o líder passa a liderança.')
  if (!memberIds().includes(userId) || userId === ME) return fail('Escolha alguém do grupo.')
  l.leaderId = userId
  l.moderators = [...new Set([...l.moderators.filter((id) => id !== userId), ME])]
  log(l, 'lider', `${nameOf(userId)} agora é o líder`, userId)
  return ok(undefined)
}

export function toggleModerator(userId: UserId): Result<boolean> {
  const l = g()
  if (!l) return fail('Sem grupo aberto.')
  if (l.leaderId !== ME) return fail('Só o líder escolhe moderadores.')
  if (!memberIds().includes(userId) || userId === l.leaderId) return fail('Escolha alguém do grupo.')
  const on = !l.moderators.includes(userId)
  l.moderators = on ? [...l.moderators, userId] : l.moderators.filter((id) => id !== userId)
  log(l, 'moderador', `${nameOf(userId)} ${on ? 'virou' : 'deixou de ser'} moderador`, userId)
  return ok(on)
}

/** Fechar (líder) apaga o grupo; sair (membro) só tira você. Nos dois casos ele some da sua tela. */
export function close() {
  db.group = null
}

export function regenerateInvite(): string | null {
  const l = g()
  if (!l || !canManage()) return null
  l.inviteCode = uid('').slice(-6).toUpperCase()
  return l.inviteCode
}
export const inviteLink = () => (g() ? `https://finduo.app/g/${g()!.inviteCode}` : '')

/* ---------- chat do grupo ---------- */

onSim('group-reply', ({ groupId }, now) => {
  const l = g()
  if (!l || l.id !== groupId) return
  const others = memberIds().filter((id) => id !== ME && !db.blocked.includes(id))
  if (!others.length) return
  const n = l.messages.length
  const from = others[hash(`${l.id}:${n}`) % others.length]
  l.messages.push({ id: uid('m'), from, kind: 'text', text: pickBy(GROUP_REPLIES, `${l.id}:${n}`), at: now, status: 'entregue', simulated: true })
})

export function sendMessage(text: string, now = Date.now()): Result {
  const l = g()
  const t = text.trim()
  if (!l) return fail('Sem grupo aberto.')
  if (!t) return fail('Escreva uma mensagem.')
  if (t.length > 500) return fail('Use até 500 caracteres.')
  l.messages.push({ id: uid('m'), from: ME, kind: 'text', text: t, at: now, status: 'enviada' })
  if (memberIds().length > 1 && !pending('group-reply').length) schedule('group-reply', { groupId: l.id }, 2400, now)
  return ok(undefined)
}

export const groupsService = {
  current: g,
  open,
  update,
  close,
  invite,
  uninvite,
  declineRequest,
  requests,
  seatsOf,
  seatsTaken,
  memberIds,
  isLeader,
  canManage,
  transferLeadership,
  toggleModerator,
  regenerateInvite,
  inviteLink,
  sendMessage,
} satisfies GroupsService
