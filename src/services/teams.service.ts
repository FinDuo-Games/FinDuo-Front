/** Times e clãs: identidade própria, elenco com posições, vagas e candidaturas. */
import { averageRank, gameById, rankInRange } from '@/domain/games'
import { hash, uid } from '@/domain/hash'
import { PLAN_LIMITS } from '@/domain/plans'
import { ME, fail, ok, type Application, type Result, type Team, type UserId, type Vacancy } from '@/domain/types'
import type { TeamsService } from '@/services/contracts'
import { USERS } from '@/mocks/users'
import { db } from '@/services/local/db'
import { cancelSims, onSim, schedule } from '@/services/local/simulator'
import { notify } from '@/services/notifications.service'
import { isRemoteTeam, newRemoteId, remoteTeams, teamsOnline } from '@/services/remote/teams'
import { nameOf, userOf } from '@/services/users.service'

export interface TeamDraft {
  name: string
  tag: string
  emoji: string
  color: string
  logoMedia?: string
  description: string
  game: string
  position: string
  requirements: Team['requirements']
}

export const TEAM_COLORS = ['#8b5cf6', '#f59e0b', '#22c55e', '#38bdf8', '#f43f5e', '#e879f9'] as const

export const teamById = (id: string) => db.teams.find((t) => t.id === id)
const link = (t: Team) => `/times/${t.id}`

export const isMember = (t: Team, id: UserId) => t.members.some((m) => m.userId === id)
export const isTeamAdmin = (t: Team, id: UserId) => t.captainId === id || t.admins.includes(id)

/** Elo do jogador no jogo do time (você ou alguém de demonstração). */
export function rankIn(game: string, id: UserId) {
  const games = id === ME ? db.me.games : userOf(id)?.games
  return games?.find((g) => g.game === game)?.rank
}
export const teamAverageRank = (t: Team) => averageRank(t.game, t.members.map((m) => rankIn(t.game, m.userId)))

/** Cumpre os requisitos da vaga (ou do time)? Devolve o motivo se não. */
export function applyBlocker(t: Team, v: Vacancy | undefined, id: UserId, mic: boolean): string | null {
  const min = v?.rankMin ?? t.requirements.rankMin
  if (min && !rankInRange(t.game, rankIn(t.game, id), min)) return `Pede ${min}+ em ${gameById(t.game)?.name}.`
  if (t.requirements.mic && !mic) return 'O time pede microfone.'
  return null
}

function validate(d: TeamDraft): string | null {
  if (d.name.trim().length < 3 || d.name.trim().length > 32) return 'Nome entre 3 e 32 letras.'
  if (!/^[A-Za-z0-9]{2,5}$/.test(d.tag)) return 'Tag de 2 a 5 letras ou números, sem espaço.'
  if (!gameById(d.game)) return 'Escolha um jogo.'
  if (d.description.trim().length < 10) return 'Descreva o time em pelo menos 10 letras.'
  if (d.description.length > 300) return 'Descrição com até 300 letras.'
  return null
}

/* ---------- simulador ---------- */

/** Time de demonstração responde sua candidatura pelos requisitos. */
onSim('team-answer', ({ applicationId }, now) => {
  const a = db.applications.find((x) => x.id === applicationId)
  const t = a && teamById(a.teamId)
  if (!a || !t || a.status !== 'pendente') return
  const v = t.vacancies.find((x) => x.id === a.vacancyId)
  const reason = applyBlocker(t, v, ME, db.me.mic)
  a.respondedAt = now
  a.simulated = true
  if (reason) {
    a.status = 'recusada'
    notify('times', 'Candidatura recusada', `${t.name}: ${reason}`, { link: link(t), actorId: t.captainId, simulated: true, now })
    return
  }
  a.status = 'aceita'
  t.members.push({ userId: ME, position: v?.role ?? 'Reserva' })
  if (v) v.open = false
  notify('times', 'Bem-vindo ao time!', `Você agora é do ${t.name} [${t.tag}].`, { link: link(t), actorId: t.captainId, simulated: true, now })
})

/** Jogador de demonstração se candidata à vaga do seu time. */
onSim('team-incoming', ({ teamId, vacancyId, userId }, now) => {
  const t = teamById(teamId)
  const v = t?.vacancies.find((x) => x.id === vacancyId)
  if (!t || !v || !v.open || isMember(t, userId) || db.applications.some((a) => a.teamId === teamId && a.userId === userId && a.status === 'pendente')) return
  db.applications.unshift({ id: uid('ap'), teamId, vacancyId, userId, message: `Jogo de ${v.role}, tenho disponibilidade nos horários do time.`, status: 'pendente', createdAt: now, simulated: true })
  notify('times', 'Nova candidatura', `${nameOf(userId)} quer a vaga de ${v.role} no ${t.name}.`, { link: `${link(t)}?aba=gestao`, actorId: userId, simulated: true, now })
})

/* ---------- comandos ---------- */

export function create(d: TeamDraft, plusOk: boolean, now = Date.now()): Result<Team> {
  const err = validate(d)
  if (err) return fail(err)
  const plan = db.account?.plan ?? 'free'
  if (db.teams.filter((t) => t.captainId === ME).length >= PLAN_LIMITS[plan].teams) return fail(plan === 'free' ? 'No plano grátis dá pra criar 1 time. Com o Plus, até 3.' : 'Você chegou ao limite de 3 times.')
  if (d.logoMedia && !plusOk) return fail('Logo com foto é do Plus.')
  if (db.teams.some((t) => t.tag.toUpperCase() === d.tag.toUpperCase() && t.game === d.game)) return fail('Já existe um time com essa tag nesse jogo.')
  const t: Team = {
    id: teamsOnline() ? newRemoteId() : uid('t'), name: d.name.trim(), tag: d.tag.toUpperCase(), emoji: d.emoji, color: d.color, logoMedia: d.logoMedia,
    description: d.description.trim(), game: d.game, captainId: ME, admins: [ME],
    members: [{ userId: ME, position: d.position || 'Capitão' }], requirements: d.requirements, history: [], vacancies: [], createdAt: now,
  }
  db.teams.unshift(t)
  if (isRemoteTeam(t.id)) void remoteTeams.create(t, d.position)
  return ok(t)
}

export function update(id: string, d: TeamDraft, plusOk: boolean): Result<Team> {
  const t = teamById(id)
  if (!t) return fail('Time não encontrado.')
  if (!isTeamAdmin(t, ME)) return fail('Só capitão e admins editam.')
  const err = validate({ ...d, game: t.game })
  if (err) return fail(err)
  if (d.logoMedia && d.logoMedia !== t.logoMedia && !plusOk) return fail('Logo com foto é do Plus.')
  Object.assign(t, { name: d.name.trim(), tag: d.tag.toUpperCase(), emoji: d.emoji, color: d.color, logoMedia: d.logoMedia, description: d.description.trim(), requirements: d.requirements })
  const mine = t.members.find((m) => m.userId === ME)
  if (mine && d.position) mine.position = d.position
  if (isRemoteTeam(id)) void remoteTeams.update(t, mine && d.position ? d.position : undefined)
  return ok(t)
}

export function dissolve(id: string): Result {
  const t = teamById(id)
  if (!t || t.captainId !== ME) return fail('Só o capitão desfaz o time.')
  db.teams = db.teams.filter((x) => x.id !== id)
  db.applications = db.applications.filter((a) => a.teamId !== id)
  cancelSims((j) => j.payload.teamId === id)
  if (isRemoteTeam(id)) void remoteTeams.dissolve(id)
  return ok(undefined)
}

export function postVacancy(id: string, v: { role: string; rankMin?: string; description: string; featured?: boolean }, plusOk: boolean, now = Date.now()): Result<Vacancy> {
  const t = teamById(id)
  if (!t || !isTeamAdmin(t, ME)) return fail('Só capitão e admins abrem vagas.')
  if (!v.role.trim()) return fail('Escolha a posição.')
  if (v.description.trim().length < 10) return fail('Descreva a vaga em pelo menos 10 letras.')
  if (v.featured && !plusOk) return fail('Vaga em destaque é do Plus.')
  if (t.vacancies.filter((x) => x.open).length >= 5) return fail('Até 5 vagas abertas por time.')
  const remote = isRemoteTeam(id)
  const vac: Vacancy = { id: remote ? newRemoteId() : uid('v'), role: v.role.trim(), rankMin: v.rankMin || undefined, description: v.description.trim(), open: true, featured: v.featured, createdAt: now }
  t.vacancies.unshift(vac)
  if (remote) {
    void remoteTeams.postVacancy(id, vac)
    return ok(vac)
  }
  /* candidatos de demonstração: jogam o jogo, cumprem o elo, não são do time */
  USERS.filter((u) => !isMember(t, u.id) && !db.blocked.includes(u.id) && u.games.some((g) => g.game === t.game) && !applyBlocker(t, vac, u.id, u.mic))
    .sort((a, b) => (hash(vac.id + a.id) % 101) - (hash(vac.id + b.id) % 101))
    .slice(0, 2)
    .forEach((u, i) => schedule('team-incoming', { teamId: t.id, vacancyId: vac.id, userId: u.id }, 6000 + i * 5000, now))
  return ok(vac)
}

export function setVacancyOpen(id: string, vacancyId: string, open: boolean): Result {
  const t = teamById(id)
  const v = t?.vacancies.find((x) => x.id === vacancyId)
  if (!t || !v || !isTeamAdmin(t, ME)) return fail('Só capitão e admins mexem nas vagas.')
  v.open = open
  if (!open) cancelSims((j) => j.kind === 'team-incoming' && j.payload.vacancyId === vacancyId)
  if (isRemoteTeam(id)) void remoteTeams.setVacancyOpen(id, vacancyId, open)
  return ok(undefined)
}

export function apply(id: string, vacancyId: string | undefined, message: string, now = Date.now()): Result<Application> {
  const t = teamById(id)
  if (!t) return fail('Time não encontrado.')
  if (isMember(t, ME)) return fail('Você já é do time.')
  if (db.blocked.includes(t.captainId)) return fail('Você bloqueou o capitão desse time.')
  const v = vacancyId ? t.vacancies.find((x) => x.id === vacancyId) : undefined
  if (vacancyId && (!v || !v.open)) return fail('Essa vaga fechou.')
  if (db.applications.some((a) => a.teamId === id && a.userId === ME && a.status === 'pendente')) return fail('Você já tem uma candidatura pendente nesse time.')
  if (message.length > 300) return fail('Mensagem com até 300 letras.')
  const remote = isRemoteTeam(id)
  const a: Application = { id: remote ? newRemoteId() : uid('ap'), teamId: id, vacancyId, userId: ME, message: message.trim(), status: 'pendente', createdAt: now }
  db.applications.unshift(a)
  if (remote) {
    void remoteTeams.apply(a)
    return ok(a)
  }
  if (t.captainId !== ME) schedule('team-answer', { applicationId: a.id, teamId: id }, 4500 + (hash(a.id) % 2000), now)
  return ok(a)
}

export function cancelApplication(applicationId: string): Result {
  const a = db.applications.find((x) => x.id === applicationId)
  if (!a || a.userId !== ME || a.status !== 'pendente') return fail('Não há candidatura pendente.')
  a.status = 'cancelada'
  cancelSims((j) => j.kind === 'team-answer' && j.payload.applicationId === applicationId)
  if (isRemoteTeam(a.teamId)) void remoteTeams.cancelApplication(applicationId)
  return ok(undefined)
}

export function respond(applicationId: string, accept: boolean, now = Date.now()): Result {
  const a = db.applications.find((x) => x.id === applicationId)
  const t = a && teamById(a.teamId)
  if (!a || !t || a.status !== 'pendente') return fail('Candidatura não encontrada.')
  if (!isTeamAdmin(t, ME)) return fail('Só capitão e admins respondem.')
  a.status = accept ? 'aceita' : 'recusada'
  a.respondedAt = now
  if (accept) {
    const v = t.vacancies.find((x) => x.id === a.vacancyId)
    t.members.push({ userId: a.userId, position: v?.role ?? 'Reserva' })
    if (v) v.open = false
  }
  if (isRemoteTeam(t.id)) void remoteTeams.respond(applicationId, accept)
  return ok(undefined)
}

export function setAdmin(id: string, userId: UserId, on: boolean): Result {
  const t = teamById(id)
  if (!t || t.captainId !== ME) return fail('Só o capitão escolhe admins.')
  if (!isMember(t, userId) || userId === ME) return fail('Escolha alguém do time.')
  t.admins = on ? [...new Set([...t.admins, userId])] : t.admins.filter((x) => x !== userId)
  if (isRemoteTeam(id)) void remoteTeams.setAdmin(id, userId, on)
  return ok(undefined)
}

export function transferCaptain(id: string, userId: UserId): Result {
  const t = teamById(id)
  if (!t || t.captainId !== ME) return fail('Só o capitão passa a braçadeira.')
  if (!isMember(t, userId) || userId === ME) return fail('Escolha alguém do time.')
  t.captainId = userId
  t.admins = [...new Set([...t.admins, userId])]
  if (isRemoteTeam(id)) void remoteTeams.transferCaptain(id, userId)
  return ok(undefined)
}

export function setPosition(id: string, userId: UserId, position: string): Result {
  const t = teamById(id)
  const m = t?.members.find((x) => x.userId === userId)
  if (!t || !m || !isTeamAdmin(t, ME)) return fail('Só capitão e admins mudam posições.')
  m.position = position.trim() || m.position
  if (isRemoteTeam(id)) void remoteTeams.setPosition(id, userId, m.position)
  return ok(undefined)
}

export function removeMember(id: string, userId: UserId): Result {
  const t = teamById(id)
  if (!t || !isTeamAdmin(t, ME)) return fail('Só capitão e admins removem.')
  if (userId === t.captainId) return fail('O capitão não pode ser removido.')
  if (t.admins.includes(userId) && t.captainId !== ME) return fail('Só o capitão remove admins.')
  t.members = t.members.filter((m) => m.userId !== userId)
  t.admins = t.admins.filter((x) => x !== userId)
  if (isRemoteTeam(id)) void remoteTeams.removeMember(id, userId)
  return ok(undefined)
}

export function leave(id: string): Result {
  const t = teamById(id)
  if (!t || !isMember(t, ME)) return fail('Você não está nesse time.')
  if (t.captainId === ME) return fail('Passe a braçadeira ou desfaça o time antes de sair.')
  t.members = t.members.filter((m) => m.userId !== ME)
  t.admins = t.admins.filter((x) => x !== ME)
  if (isRemoteTeam(id)) void remoteTeams.leave(id)
  return ok(undefined)
}

export const teamsService = {
  all: () => db.teams,
  get: teamById,
  isMember,
  isAdmin: isTeamAdmin,
  averageRank: teamAverageRank,
  applyBlocker: (t: Team, v?: Vacancy) => applyBlocker(t, v, ME, db.me.mic),
  applications: (teamId?: string) => db.applications.filter((a) => !teamId || a.teamId === teamId),
  myApplications: () => db.applications.filter((a) => a.userId === ME),
  create,
  update,
  dissolve,
  postVacancy,
  setVacancyOpen,
  apply,
  cancelApplication,
  respond,
  setAdmin,
  transferCaptain,
  setPosition,
  removeMember,
  leave,
} satisfies TeamsService
