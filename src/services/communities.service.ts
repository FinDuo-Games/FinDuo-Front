/** Comunidades: espaços permanentes com membros, papéis, pedidos, convites, eventos e partidas. */
import { hash, uid } from '@/domain/hash'
import { PLAN_LIMITS } from '@/domain/plans'
import { isoDate } from '@/domain/time'
import { ME, fail, ok, type Community, type CommunityEvent, type Result, type UserId } from '@/domain/types'
import type { CommunitiesService } from '@/services/contracts'
import { USERS } from '@/mocks/users'
import { db } from '@/services/local/db'
import { cancelSims, onSim, schedule } from '@/services/local/simulator'
import { notify } from '@/services/notifications.service'
import { nameOf, userOf } from '@/services/users.service'

export type CommunityRole = 'dono' | 'admin' | 'moderador' | 'membro'

export interface CommunityDraft {
  name: string
  description: string
  emoji: string
  cover: string
  coverMedia?: string
  avatarMedia?: string
  game?: string
  categories: string[]
  visibility: Community['visibility']
  rules: string
}

export const CATEGORIES = ['FPS', 'MOBA', 'Battle royale', 'RPG', 'Competitivo', 'Casual', 'Campeonatos', 'Aprendendo', 'Horário', 'Vários jogos'] as const
export const COVERS = ['violeta', 'laranja', 'azul', 'noite', 'verde', 'rosa', 'ouro'] as const
export const EMOJIS = ['🎯', '🔫', '🪂', '🌙', '🐉', '🏹', '🏆', '🎮', '⚡', '🛡️', '🔥', '👾'] as const

export const communityById = (id: string) => db.communities.find((c) => c.id === id)
const link = (c: Community) => `/comunidades/${c.id}`

export function roleOf(c: Community, userId: UserId): CommunityRole | null {
  if (c.ownerId === userId) return 'dono'
  if (c.admins.includes(userId)) return 'admin'
  if (c.moderators.includes(userId)) return 'moderador'
  if (c.members.includes(userId)) return 'membro'
  return null
}
const isStaff = (c: Community, id: UserId) => ['dono', 'admin', 'moderador'].includes(roleOf(c, id) ?? '')
const isAdmin = (c: Community, id: UserId) => ['dono', 'admin'].includes(roleOf(c, id) ?? '')

function validate(d: CommunityDraft): string | null {
  const n = d.name.trim()
  if (n.length < 3) return 'Nome com pelo menos 3 letras.'
  if (n.length > 40) return 'Nome com até 40 letras.'
  if (d.description.trim().length < 10) return 'Descreva a comunidade em pelo menos 10 letras.'
  if (d.description.length > 300) return 'Descrição com até 300 letras.'
  if (!d.categories.length) return 'Escolha pelo menos uma categoria.'
  if (d.categories.length > 4) return 'Até 4 categorias.'
  return null
}

/* ---------- simulador ---------- */

onSim('community-approval', ({ communityId }, now) => {
  const c = communityById(communityId)
  if (!c || !c.requests.includes(ME)) return
  c.requests = c.requests.filter((x) => x !== ME)
  c.members.push(ME)
  notify('comunidades', 'Pedido aceito', `Você entrou em ${c.name}.`, { link: link(c), actorId: c.ownerId, simulated: true, now })
})
onSim('community-incoming', ({ communityId, userId }, now) => {
  const c = communityById(communityId)
  if (!c || c.members.includes(userId) || db.blocked.includes(userId)) return
  if (c.visibility === 'privada') {
    if (!c.requests.includes(userId)) c.requests.push(userId)
    notify('comunidades', 'Pedido de entrada', `${nameOf(userId)} quer entrar em ${c.name}.`, { link: `${link(c)}?aba=admin`, actorId: userId, simulated: true, now })
  } else {
    c.members.push(userId)
    notify('comunidades', 'Membro novo', `${nameOf(userId)} entrou em ${c.name}.`, { link: link(c), actorId: userId, simulated: true, now })
  }
})
onSim('community-invite-answer', ({ communityId, userId }, now) => {
  const c = communityById(communityId)
  const u = userOf(userId)
  if (!c || !u || !c.invites.includes(userId)) return
  c.invites = c.invites.filter((x) => x !== userId)
  if (u.presence === 'indisponivel') return
  c.members.push(userId)
  notify('comunidades', 'Convite aceito', `${u.tag} entrou em ${c.name}.`, { link: link(c), actorId: userId, simulated: true, now })
})

/** Quem do mundo de demonstração se interessaria: joga o jogo principal (ou qualquer um, sem jogo). */
function interested(c: Community, limit = 2): UserId[] {
  return USERS.filter((u) => !c.members.includes(u.id) && !db.blocked.includes(u.id) && (!c.game || u.games.some((g) => g.game === c.game)))
    .sort((a, b) => (hash(c.id + a.id) % 97) - (hash(c.id + b.id) % 97))
    .slice(0, limit)
    .map((u) => u.id)
}

/* ---------- comandos ---------- */

export function create(d: CommunityDraft, plusOk: boolean, now = Date.now()): Result<Community> {
  const err = validate(d)
  if (err) return fail(err)
  const plan = db.account?.plan ?? 'free'
  const owned = db.communities.filter((c) => c.ownerId === ME).length
  if (owned >= PLAN_LIMITS[plan].communities) return fail(plan === 'free' ? 'No plano grátis dá pra criar 1 comunidade. Com o Plus, até 5.' : 'Você chegou ao limite de 5 comunidades.')
  if (d.coverMedia && !plusOk) return fail('Capa com foto é do Plus.')
  const c: Community = {
    id: uid('cm'), ...d, name: d.name.trim(), description: d.description.trim(), rules: d.rules.trim(),
    ownerId: ME, admins: [ME], moderators: [], members: [ME], requests: [], invites: [], events: [], createdAt: now,
  }
  db.communities.unshift(c)
  interested(c).forEach((id, i) => schedule('community-incoming', { communityId: c.id, userId: id }, 6000 + i * 5000, now))
  return ok(c)
}

export function update(id: string, d: CommunityDraft, plusOk: boolean): Result<Community> {
  const c = communityById(id)
  if (!c) return fail('Comunidade não encontrada.')
  if (!isAdmin(c, ME)) return fail('Só donos e admins editam.')
  const err = validate(d)
  if (err) return fail(err)
  if (d.coverMedia && d.coverMedia !== c.coverMedia && !plusOk) return fail('Capa com foto é do Plus.')
  Object.assign(c, { ...d, name: d.name.trim(), description: d.description.trim(), rules: d.rules.trim() })
  return ok(c)
}

export function remove(id: string): Result {
  const c = communityById(id)
  if (!c) return fail('Comunidade não encontrada.')
  if (c.ownerId !== ME) return fail('Só o dono exclui a comunidade.')
  db.communities = db.communities.filter((x) => x.id !== id)
  for (const p of db.posts) if (p.communityId === id) p.communityId = undefined
  for (const p of db.parties) if (p.communityId === id) p.communityId = undefined
  cancelSims((j) => j.payload.communityId === id)
  return ok(undefined)
}

/** Pública: entra na hora. Privada: manda pedido (o dono de demonstração responde). */
export function join(id: string, now = Date.now()): Result<'entrou' | 'pedido'> {
  const c = communityById(id)
  if (!c) return fail('Comunidade não encontrada.')
  if (c.members.includes(ME)) return fail('Você já faz parte.')
  if (db.blocked.includes(c.ownerId)) return fail('Você bloqueou o dono dessa comunidade.')
  if (c.invites.includes(ME)) return acceptInvite(id).ok ? ok('entrou') : fail('Convite inválido.')
  if (c.visibility === 'publica') {
    c.members.push(ME)
    return ok('entrou')
  }
  if (c.requests.includes(ME)) return fail('Pedido já enviado.')
  c.requests.push(ME)
  if (c.ownerId !== ME) schedule('community-approval', { communityId: id }, 4000 + (hash(id) % 2000), now)
  return ok('pedido')
}

export function leave(id: string): Result {
  const c = communityById(id)
  if (!c || !c.members.includes(ME)) return fail('Você não está nessa comunidade.')
  if (c.ownerId === ME) return fail('O dono não sai: exclua a comunidade ou passe a posse.')
  c.members = c.members.filter((x) => x !== ME)
  c.admins = c.admins.filter((x) => x !== ME)
  c.moderators = c.moderators.filter((x) => x !== ME)
  return ok(undefined)
}

export function cancelRequest(id: string): Result {
  const c = communityById(id)
  if (!c || !c.requests.includes(ME)) return fail('Sem pedido pendente.')
  c.requests = c.requests.filter((x) => x !== ME)
  cancelSims((j) => j.kind === 'community-approval' && j.payload.communityId === id)
  return ok(undefined)
}

export function acceptInvite(id: string): Result {
  const c = communityById(id)
  if (!c || !c.invites.includes(ME)) return fail('Convite não encontrado.')
  c.invites = c.invites.filter((x) => x !== ME)
  c.requests = c.requests.filter((x) => x !== ME)
  if (!c.members.includes(ME)) c.members.push(ME)
  return ok(undefined)
}
export function declineInvite(id: string): Result {
  const c = communityById(id)
  if (!c || !c.invites.includes(ME)) return fail('Convite não encontrado.')
  c.invites = c.invites.filter((x) => x !== ME)
  return ok(undefined)
}

export function answerRequest(id: string, userId: UserId, accept: boolean): Result {
  const c = communityById(id)
  if (!c) return fail('Comunidade não encontrada.')
  if (!isStaff(c, ME)) return fail('Só a moderação responde pedidos.')
  if (!c.requests.includes(userId)) return fail('Pedido não encontrado.')
  c.requests = c.requests.filter((x) => x !== userId)
  if (accept) c.members.push(userId)
  return ok(undefined)
}

export function setRole(id: string, userId: UserId, role: 'admin' | 'moderador' | 'membro'): Result {
  const c = communityById(id)
  if (!c) return fail('Comunidade não encontrada.')
  if (!isAdmin(c, ME)) return fail('Só donos e admins mudam papéis.')
  if (userId === ME || userId === c.ownerId) return fail('Esse papel não pode mudar.')
  if (!c.members.includes(userId)) return fail('Essa pessoa não é membro.')
  if (role === 'admin' && c.ownerId !== ME) return fail('Só o dono nomeia admins.')
  c.admins = c.admins.filter((x) => x !== userId)
  c.moderators = c.moderators.filter((x) => x !== userId)
  if (role === 'admin') c.admins.push(userId)
  if (role === 'moderador') c.moderators.push(userId)
  return ok(undefined)
}

export function removeMember(id: string, userId: UserId): Result {
  const c = communityById(id)
  if (!c) return fail('Comunidade não encontrada.')
  const mine = roleOf(c, ME)
  const theirs = roleOf(c, userId)
  const rank = { dono: 3, admin: 2, moderador: 1, membro: 0 }
  if (!mine || !theirs || rank[mine] < 1 || rank[mine] <= rank[theirs]) return fail('Você não pode remover essa pessoa.')
  c.members = c.members.filter((x) => x !== userId)
  c.admins = c.admins.filter((x) => x !== userId)
  c.moderators = c.moderators.filter((x) => x !== userId)
  return ok(undefined)
}

export function inviteUser(id: string, userId: UserId, now = Date.now()): Result {
  const c = communityById(id)
  if (!c || !c.members.includes(ME)) return fail('Entre na comunidade antes de convidar.')
  if (c.visibility === 'privada' && !isStaff(c, ME)) return fail('Em comunidade privada, só a moderação convida.')
  if (c.members.includes(userId)) return fail(`${nameOf(userId)} já faz parte.`)
  if (c.invites.includes(userId)) return fail('Convite já enviado.')
  if (db.blocked.includes(userId)) return fail('Você bloqueou esse jogador.')
  c.invites.push(userId)
  schedule('community-invite-answer', { communityId: id, userId }, 5000 + (hash(userId) % 2000), now)
  return ok(undefined)
}

export function addEvent(id: string, e: Omit<CommunityEvent, 'id' | 'going' | 'createdBy'>, now = Date.now()): Result<CommunityEvent> {
  const c = communityById(id)
  if (!c) return fail('Comunidade não encontrada.')
  if (!isStaff(c, ME)) return fail('Só a moderação cria eventos.')
  if (e.title.trim().length < 3) return fail('Título com pelo menos 3 letras.')
  if (!e.date || e.date < isoDate(now)) return fail('Escolha uma data a partir de hoje.')
  if (!/^\d{2}:\d{2}$/.test(e.time)) return fail('Escolha o horário.')
  const ev: CommunityEvent = { ...e, title: e.title.trim(), description: e.description.trim(), id: uid('ev'), going: [ME], createdBy: ME }
  c.events.push(ev)
  return ok(ev)
}
export function removeEvent(id: string, eventId: string): Result {
  const c = communityById(id)
  if (!c || !isStaff(c, ME)) return fail('Só a moderação remove eventos.')
  c.events = c.events.filter((e) => e.id !== eventId)
  return ok(undefined)
}
export function toggleGoing(id: string, eventId: string): Result<boolean> {
  const c = communityById(id)
  const e = c?.events.find((x) => x.id === eventId)
  if (!c || !e) return fail('Evento não encontrado.')
  if (!c.members.includes(ME)) return fail('Entre na comunidade pra confirmar presença.')
  const going = !e.going.includes(ME)
  e.going = going ? [...e.going, ME] : e.going.filter((x) => x !== ME)
  return ok(going)
}

export const communitiesService = {
  all: () => db.communities,
  get: communityById,
  roleOf,
  create,
  update,
  remove,
  join,
  leave,
  cancelRequest,
  acceptInvite,
  declineInvite,
  answerRequest,
  setRole,
  removeMember,
  inviteUser,
  addEvent,
  removeEvent,
  toggleGoing,
} satisfies CommunitiesService
