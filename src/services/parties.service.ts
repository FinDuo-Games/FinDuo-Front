/** Central de partidas: criar, pedir pra entrar, convidar, aprovar, editar, cancelar, encerrar. */
import { compatibility } from '@/domain/compatibility'
import { gameById } from '@/domain/games'
import { hash, uid } from '@/domain/hash'
import { effectiveStatus, freeSeats, isActive, joinBlocker, validateParty, type Joiner, type PartyDraft } from '@/domain/parties'
import { ME, fail, ok, type Party, type Result, type UserId } from '@/domain/types'
import type { PartiesService } from '@/services/contracts'
import { USERS } from '@/mocks/users'
import { db } from '@/services/local/db'
import { cancelSims, onSim, schedule } from '@/services/local/simulator'
import { notify } from '@/services/notifications.service'
import { matchableOfUser, myMatchable, nameOf, userOf } from '@/services/users.service'

export const partyById = (id: string) => db.parties.find((p) => p.id === id)
const me = (): Joiner => ({ id: ME, games: db.me.games, platform: db.me.platform, mic: db.me.mic })
const joinerOf = (id: UserId): Joiner | null => {
  const u = userOf(id)
  return u ? { id, games: u.games, platform: u.platform, mic: u.mic } : null
}
const link = (p: Party) => `/partidas/${p.id}`

function hostOnly(id: string): Result<Party> {
  const p = partyById(id)
  if (!p) return fail('Partida não encontrada.')
  if (p.hostId !== ME) return fail('Só o anfitrião pode fazer isso.')
  return ok(p)
}

/* ---------- simulador ---------- */

/** Anfitrião de demonstração decide seu pedido: aprova se você cumpre os requisitos. */
onSim('party-host-decision', ({ partyId }, now) => {
  const p = partyById(partyId)
  if (!p || !p.requests.includes(ME)) return
  p.requests = p.requests.filter((id) => id !== ME)
  const reason = joinBlocker(p, me(), now)
  if (reason) {
    p.declined.push(ME)
    notify('partidas', 'Pedido recusado', `${nameOf(p.hostId)} recusou: ${reason}`, { link: link(p), actorId: p.hostId, simulated: true, now })
  } else {
    p.participants.push(ME)
    notify('partidas', 'Pedido aprovado', `Você entrou em "${p.title}".`, { link: link(p), actorId: p.hostId, simulated: true, now })
  }
})

/** Jogador de demonstração responde seu convite: aceita se não está indisponível e ainda tem vaga. */
onSim('party-invite-answer', ({ partyId, userId }, now) => {
  const p = partyById(partyId)
  const u = userOf(userId)
  if (!p || !u || !p.invites.includes(userId)) return
  p.invites = p.invites.filter((id) => id !== userId)
  if (u.presence !== 'indisponivel' && freeSeats(p) > 0 && isActive(effectiveStatus(p, now))) {
    p.participants.push(userId)
    notify('partidas', 'Convite aceito', `${u.tag} entrou em "${p.title}".`, { link: link(p), actorId: userId, simulated: true, now })
  } else {
    p.declined.push(userId)
    notify('partidas', 'Convite recusado', `${u.tag} não pode em "${p.title}".`, { link: link(p), actorId: userId, simulated: true, now })
  }
})

/** Jogador de demonstração pede pra entrar na sua partida. */
onSim('party-incoming-request', ({ partyId, userId }, now) => {
  const p = partyById(partyId)
  const who = joinerOf(userId)
  if (!p || !who || p.hostId !== ME || joinBlocker(p, who, now) || db.blocked.includes(userId)) return
  p.requests.push(userId)
  notify('partidas', 'Pedido pra entrar', `${nameOf(userId)} quer entrar em "${p.title}".`, { link: link(p), actorId: userId, simulated: true, now })
})

/** Quem do mundo de demonstração pediria pra entrar: joga o jogo, está on, cumpre requisitos. Mais compatíveis primeiro. */
export function likelyJoiners(p: Party, now = Date.now(), limit = 2): UserId[] {
  return USERS.filter((u) => (u.presence === 'procurando' || u.presence === 'online') && u.games.some((g) => g.game === p.game) && !db.blocked.includes(u.id))
    .filter((u) => !joinBlocker(p, { id: u.id, games: u.games, platform: u.platform, mic: u.mic }, now))
    .map((u) => ({ id: u.id, score: compatibility(myMatchable(), matchableOfUser(u), { focusGame: p.game }).score }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, limit)
    .map((x) => x.id)
}

/* ---------- comandos ---------- */

export function create(d: PartyDraft, extra: Partial<Pick<Party, 'communityId' | 'teamId' | 'groupId' | 'participants'>> = {}, now = Date.now()): Result<Party> {
  const participants = [...new Set([ME, ...(extra.participants ?? [])])].slice(0, d.size)
  const errors = validateParty(d, now, participants.length)
  const first = Object.values(errors)[0]
  if (first) return fail(first)
  const p: Party = {
    id: uid('p'), hostId: ME, ...d, title: d.title.trim(), description: d.description.trim(),
    rankMin: d.rankMin || undefined, rankMax: d.rankMax || undefined,
    status: 'aberta', participants, requests: [], invites: [], declined: [], createdAt: now,
    communityId: extra.communityId, teamId: extra.teamId, groupId: extra.groupId,
  }
  db.parties.unshift(p)
  notify('partidas', 'Partida criada', `"${p.title}" está no ar.`, { link: link(p), now })
  if (p.visibility === 'publica') likelyJoiners(p, now).forEach((id, i) => schedule('party-incoming-request', { partyId: p.id, userId: id }, 5000 + i * 4000, now))
  return ok(p)
}

export function update(id: string, d: PartyDraft, now = Date.now()): Result<Party> {
  const r = hostOnly(id)
  if (!r.ok) return r
  const p = r.value
  if (!isActive(effectiveStatus(p, now))) return fail('Partida encerrada não pode ser editada.')
  const first = Object.values(validateParty(d, now, p.participants.length))[0]
  if (first) return fail(first)
  Object.assign(p, { ...d, title: d.title.trim(), description: d.description.trim(), rankMin: d.rankMin || undefined, rankMax: d.rankMax || undefined })
  return ok(p)
}

export function requestJoin(id: string, now = Date.now()): Result {
  const p = partyById(id)
  if (!p) return fail('Partida não encontrada.')
  if (db.blocked.includes(p.hostId)) return fail('Você bloqueou o anfitrião.')
  const reason = joinBlocker(p, me(), now)
  if (reason) return fail(reason)
  p.requests.push(ME)
  p.declined = p.declined.filter((x) => x !== ME)
  if (p.hostId !== ME && userOf(p.hostId)) schedule('party-host-decision', { partyId: id }, 3500 + (hash(id) % 1500), now)
  return ok(undefined)
}

export function cancelRequest(id: string): Result {
  const p = partyById(id)
  if (!p || !p.requests.includes(ME)) return fail('Não há pedido seu nessa partida.')
  p.requests = p.requests.filter((x) => x !== ME)
  cancelSims((j) => j.kind === 'party-host-decision' && j.payload.partyId === id)
  return ok(undefined)
}

export function approve(id: string, userId: UserId): Result {
  const r = hostOnly(id)
  if (!r.ok) return r
  const p = r.value
  if (!p.requests.includes(userId)) return fail('Pedido não encontrado.')
  if (freeSeats(p) === 0) return fail('A partida está completa.')
  p.requests = p.requests.filter((x) => x !== userId)
  p.participants.push(userId)
  return ok(undefined)
}

export function decline(id: string, userId: UserId): Result {
  const r = hostOnly(id)
  if (!r.ok) return r
  r.value.requests = r.value.requests.filter((x) => x !== userId)
  r.value.declined.push(userId)
  return ok(undefined)
}

export function invite(id: string, userId: UserId, now = Date.now()): Result {
  const r = hostOnly(id)
  if (!r.ok) return r
  const p = r.value
  if (!isActive(effectiveStatus(p, now))) return fail('A partida não está aberta.')
  if (db.blocked.includes(userId)) return fail('Você bloqueou esse jogador.')
  if (p.participants.includes(userId)) return fail(`${nameOf(userId)} já está na partida.`)
  if (p.invites.includes(userId)) return fail('Convite já enviado.')
  if (freeSeats(p) === 0) return fail('A partida está completa.')
  p.invites.push(userId)
  p.declined = p.declined.filter((x) => x !== userId)
  schedule('party-invite-answer', { partyId: id, userId }, 4000 + (hash(userId) % 2000), now)
  return ok(undefined)
}

export function removeParticipant(id: string, userId: UserId): Result {
  const r = hostOnly(id)
  if (!r.ok) return r
  if (userId === ME) return fail('O anfitrião não sai: cancele a partida.')
  r.value.participants = r.value.participants.filter((x) => x !== userId)
  return ok(undefined)
}

export function acceptInvite(id: string, now = Date.now()): Result {
  const p = partyById(id)
  if (!p || !p.invites.includes(ME)) return fail('Convite não encontrado.')
  if (!isActive(effectiveStatus(p, now))) return fail('Essa partida não está mais aberta.')
  if (freeSeats(p) === 0) return fail('A partida lotou antes de você aceitar.')
  p.invites = p.invites.filter((x) => x !== ME)
  p.participants.push(ME)
  return ok(undefined)
}

export function declineInvite(id: string): Result {
  const p = partyById(id)
  if (!p || !p.invites.includes(ME)) return fail('Convite não encontrado.')
  p.invites = p.invites.filter((x) => x !== ME)
  p.declined.push(ME)
  return ok(undefined)
}

export function leave(id: string): Result {
  const p = partyById(id)
  if (!p || !p.participants.includes(ME)) return fail('Você não está nessa partida.')
  if (p.hostId === ME) return fail('O anfitrião não sai: cancele a partida.')
  p.participants = p.participants.filter((x) => x !== ME)
  return ok(undefined)
}

function setStatus(id: string, status: Party['status'], allowed: Party['status'][] | 'active', now = Date.now()): Result<Party> {
  const r = hostOnly(id)
  if (!r.ok) return r
  const eff = effectiveStatus(r.value, now)
  if (allowed === 'active' ? !isActive(eff) : !allowed.includes(r.value.status)) return fail('Não dá pra mudar o status agora.')
  r.value.status = status
  return ok(r.value)
}

export const partiesService = {
  all: () => db.parties,
  get: partyById,
  create,
  update,
  requestJoin,
  cancelRequest,
  approve,
  decline,
  invite,
  removeParticipant,
  acceptInvite,
  declineInvite,
  leave,
  start: (id: string) => setStatus(id, 'em-andamento', 'active'),
  finish: (id: string) => setStatus(id, 'finalizada', ['aberta', 'em-andamento']),
  cancel: (id: string) => {
    const r = setStatus(id, 'cancelada', 'active')
    if (r.ok) cancelSims((j) => j.payload.partyId === id)
    return r
  },
  blocker: (p: Party, now = Date.now()) => joinBlocker(p, me(), now),
  likelyJoiners,
  modesOf: (game: string) => gameById(game)?.modes ?? [],
} satisfies PartiesService
