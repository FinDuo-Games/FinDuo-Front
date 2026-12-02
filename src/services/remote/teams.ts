/**
 * Real teams through the `/teams` API: roster, roles, vacancies and join requests.
 * The local db stays the synchronous cache: commands change it first, then call the API.
 * On an API error the cache reloads from the server, so the screen shows the real state.
 */
import type { Socket } from 'socket.io-client'
import { ME, type Application, type Team, type TeamMatch, type UserId, type Vacancy } from '@/domain/types'
import { hasApi, http, HttpError } from '@/services/http'
import { db } from '@/services/local/db'
import { isRemoteId, onSocket, onSynced, remoteUsers, session } from '@/services/remote/sync'
import { notify } from '@/services/notifications.service'
import { toast } from '@/shared/composables/feedback'

type RemoteRole = 'OWNER' | 'CAPTAIN' | 'MEMBER'
type RemoteStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELED'

interface RemoteUserSummary {
  id: string
  username: string
  avatarUrl?: string | null
}

interface RemoteVacancy {
  id: string
  role: string
  rankMin: string | null
  description: string
  open: boolean
  featured: boolean
  createdAt: string
}

interface RemoteTeam {
  id: string
  name: string
  tag: string
  description: string | null
  accentColor: string | null
  gameKey: string | null
  emoji: string
  rankMin: string | null
  requireMic: boolean
  requirements: string
  history: unknown
  ownerId: string
  createdAt: string
  members?: { role: RemoteRole; position: string | null; user: RemoteUserSummary }[]
  vacancies?: RemoteVacancy[]
}

interface RemoteRequest {
  id: string
  teamId: string
  userId: string
  vacancyId: string | null
  message: string | null
  status: RemoteStatus
  createdAt: string
  respondedAt: string | null
  user?: RemoteUserSummary
  team?: { id: string; name: string; tag: string }
}

const DEFAULT_COLOR = '#a6ff00'
const DEFAULT_GAME = 'valorant'

const STATUS: Record<RemoteStatus, Application['status']> = {
  PENDING: 'pendente',
  ACCEPTED: 'aceita',
  DECLINED: 'recusada',
  CANCELED: 'cancelada',
}

let socket: Socket | null = null

/** API is on and the user is signed in. */
export const teamsOnline = () => hasApi && !!session.userId

/** Team lives on the server (UUID id) and the user is signed in. */
export const isRemoteTeam = (teamId: string) => teamsOnline() && isRemoteId(teamId)

/** Id for a new team, vacancy or request: UUID when online, so the server keeps it. */
export const newRemoteId = () => crypto.randomUUID()

const toLocalId = (id: string): UserId => (id === session.userId ? ME : id)
const toRemoteId = (id: UserId): string => (id === ME ? (session.userId ?? id) : id)
const ms = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() : undefined)

function remember(u?: RemoteUserSummary) {
  if (u && u.id !== session.userId) remoteUsers[u.id] ??= { id: u.id, username: u.username, avatarUrl: u.avatarUrl }
}

/* ---------- mapping ---------- */

function toVacancy(v: RemoteVacancy): Vacancy {
  return {
    id: v.id,
    role: v.role,
    rankMin: v.rankMin ?? undefined,
    description: v.description,
    open: v.open,
    featured: v.featured || undefined,
    createdAt: ms(v.createdAt) ?? Date.now(),
  }
}

function toTeam(t: RemoteTeam): Team {
  const members = t.members ?? []
  members.forEach((m) => remember(m.user))
  const previous = db.teams.find((x) => x.id === t.id)
  return {
    id: t.id,
    name: t.name,
    tag: t.tag,
    emoji: t.emoji,
    /* team logos are local media: the server does not store them yet */
    logoMedia: previous?.logoMedia,
    color: t.accentColor ?? DEFAULT_COLOR,
    description: t.description ?? '',
    game: t.gameKey ?? DEFAULT_GAME,
    captainId: toLocalId(t.ownerId),
    admins: members.filter((m) => m.role !== 'MEMBER').map((m) => toLocalId(m.user.id)),
    members: members.map((m) => ({ userId: toLocalId(m.user.id), position: m.position ?? 'Reserva' })),
    requirements: { rankMin: t.rankMin ?? undefined, mic: t.requireMic, text: t.requirements },
    history: Array.isArray(t.history) ? (t.history as TeamMatch[]) : [],
    vacancies: (t.vacancies ?? []).map(toVacancy),
    createdAt: ms(t.createdAt) ?? Date.now(),
  }
}

function toApplication(r: RemoteRequest): Application {
  remember(r.user)
  return {
    id: r.id,
    teamId: r.teamId,
    vacancyId: r.vacancyId ?? undefined,
    userId: toLocalId(r.userId),
    message: r.message ?? '',
    status: STATUS[r.status],
    createdAt: ms(r.createdAt) ?? Date.now(),
    respondedAt: ms(r.respondedAt),
  }
}

function teamBody(t: Team) {
  return {
    name: t.name,
    tag: t.tag,
    emoji: t.emoji,
    accentColor: /^#[0-9A-Fa-f]{6}$/.test(t.color) ? t.color : undefined,
    description: t.description,
    rankMin: t.requirements.rankMin ?? null,
    requireMic: t.requirements.mic,
    requirements: t.requirements.text,
  }
}

/* ---------- cache ---------- */

function upsertTeam(t: RemoteTeam) {
  const team = toTeam(t)
  const i = db.teams.findIndex((x) => x.id === team.id)
  if (i >= 0) db.teams.splice(i, 1, team)
  else db.teams.unshift(team)
  if (team.members.some((m) => m.userId === ME)) socket?.emit('room:join', { teamId: team.id })
}

function upsertApplication(r: RemoteRequest) {
  const a = toApplication(r)
  const i = db.applications.findIndex((x) => x.id === a.id)
  if (i >= 0) db.applications.splice(i, 1, a)
  else db.applications.unshift(a)
}

function dropTeam(teamId: string) {
  db.teams = db.teams.filter((t) => t.id !== teamId)
  db.applications = db.applications.filter((a) => a.teamId !== teamId)
}

/** Replaces every server team and request in the cache. Demo teams stay. */
export async function loadTeams() {
  if (!teamsOnline()) return
  const [listed, mine, sent] = await Promise.all([
    http<RemoteTeam[]>('/teams?limit=50'),
    http<RemoteTeam[]>('/teams/mine'),
    http<RemoteRequest[]>('/teams/requests/mine'),
  ])
  const byId = new Map<string, RemoteTeam>()
  for (const t of [...listed, ...mine]) byId.set(t.id, t)
  const managed = mine.filter((t) => t.members?.some((m) => m.user.id === session.userId && m.role !== 'MEMBER'))
  const received = await Promise.all(
    managed.map((t) => http<RemoteRequest[]>(`/teams/${t.id}/requests`).catch(() => [] as RemoteRequest[])),
  )

  const teams = [...byId.values()].map(toTeam)
  db.teams = [...db.teams.filter((t) => !isRemoteId(t.id)), ...teams]

  const apps = new Map<string, Application>()
  for (const r of [...sent, ...received.flat()]) apps.set(r.id, toApplication(r))
  db.applications = [...db.applications.filter((a) => !isRemoteId(a.id)), ...apps.values()]

  for (const t of mine) socket?.emit('room:join', { teamId: t.id })
}

/** Runs a write. On error: shows the reason and reloads the real state. */
async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
  try {
    return await fn()
  } catch (e) {
    toast(errorText(e), 'erro')
    await loadTeams().catch(() => undefined)
    return undefined
  }
}

function errorText(e: unknown): string {
  if (!(e instanceof HttpError)) return 'Sem conexão com o servidor. Tente de novo.'
  if (e.status === 403) return 'Você não tem permissão pra isso no time.'
  if (e.status === 404) return 'Esse time ou vaga não existe mais.'
  if (e.status === 409) return JSON.stringify(e.body ?? '').includes('name') ? 'Já existe um time com esse nome.' : 'Não deu: o time mudou. Atualizamos a tela.'
  return 'Não deu pra salvar no servidor. Tente de novo.'
}

/* ---------- commands ---------- */

export const remoteTeams = {
  create: (t: Team, position: string) =>
    run(async () => {
      const saved = await http<RemoteTeam>('/teams', {
        method: 'POST',
        json: { id: t.id, game: t.game, position: position || undefined, ...teamBody(t) },
      })
      upsertTeam(saved)
    }),

  update: (t: Team, position?: string) =>
    run(async () => {
      const saved = await http<RemoteTeam>(`/teams/${t.id}`, { method: 'PATCH', json: teamBody(t) })
      if (position) await http(`/teams/${t.id}/members/${session.userId}`, { method: 'PATCH', json: { position } })
      upsertTeam(position ? await http<RemoteTeam>(`/teams/${t.id}`) : saved)
    }),

  dissolve: (teamId: string) => run(() => http(`/teams/${teamId}`, { method: 'DELETE' })),

  postVacancy: (teamId: string, v: Vacancy) =>
    run(() =>
      http(`/teams/${teamId}/vacancies`, {
        method: 'POST',
        json: { id: v.id, role: v.role, rankMin: v.rankMin, description: v.description, featured: !!v.featured },
      }),
    ),

  setVacancyOpen: (teamId: string, vacancyId: string, open: boolean) =>
    run(() => http(`/teams/${teamId}/vacancies/${vacancyId}`, { method: 'PATCH', json: { open } })),

  /** Public team without a vacancy: the server adds the player at once. */
  apply: (a: Application) =>
    run(async () => {
      const res = await http<RemoteTeam | { requested: true; request: RemoteRequest }>(`/teams/${a.teamId}/join`, {
        method: 'POST',
        json: { id: a.id, vacancyId: a.vacancyId, message: a.message },
      })
      if ('requested' in res) upsertApplication(res.request)
      else {
        upsertTeam(res)
        db.applications = db.applications.filter((x) => x.id !== a.id)
      }
    }),

  cancelApplication: (applicationId: string) =>
    run(() => http(`/teams/invites/${applicationId}`, { method: 'DELETE' })),

  respond: (applicationId: string, accept: boolean) =>
    run(async () => {
      const res = await http<RemoteTeam | { accepted: false }>(`/teams/invites/${applicationId}/${accept ? 'accept' : 'decline'}`, { method: 'POST' })
      if ('id' in res) upsertTeam(res)
    }),

  setAdmin: (teamId: string, userId: UserId, on: boolean) =>
    run(async () => {
      upsertTeam(await http<RemoteTeam>(`/teams/${teamId}/members/${toRemoteId(userId)}`, { method: 'PATCH', json: { role: on ? 'CAPTAIN' : 'MEMBER' } }))
    }),

  transferCaptain: (teamId: string, userId: UserId) =>
    run(async () => {
      upsertTeam(await http<RemoteTeam>(`/teams/${teamId}/transfer`, { method: 'POST', json: { userId: toRemoteId(userId) } }))
    }),

  setPosition: (teamId: string, userId: UserId, position: string) =>
    run(async () => {
      upsertTeam(await http<RemoteTeam>(`/teams/${teamId}/members/${toRemoteId(userId)}`, { method: 'PATCH', json: { position } }))
    }),

  removeMember: (teamId: string, userId: UserId) =>
    run(() => http(`/teams/${teamId}/members/${toRemoteId(userId)}`, { method: 'DELETE' })),

  leave: (teamId: string) => run(() => http(`/teams/${teamId}/leave`, { method: 'POST' })),
}

/* ---------- wiring ---------- */

onSynced(() => loadTeams().catch(() => undefined))

onSocket((s) => {
  socket = s
  s.on('connect', () => {
    for (const t of db.teams) if (isRemoteId(t.id) && t.members.some((m) => m.userId === ME)) s.emit('room:join', { teamId: t.id })
  })
  s.on('team:updated', (t: RemoteTeam) => upsertTeam(t))
  s.on('team:deleted', ({ teamId }: { teamId: string }) => dropTeam(teamId))
  s.on('team:removed', ({ teamId }: { teamId: string }) => {
    const t = db.teams.find((x) => x.id === teamId)
    if (t) {
      t.members = t.members.filter((m) => m.userId !== ME)
      t.admins = t.admins.filter((x) => x !== ME)
      notify('times', 'Você saiu do time', `Você foi removido do ${t.name}.`, { link: `/times/${teamId}`, now: Date.now() })
    }
  })
  s.on('team:request', (r: RemoteRequest) => {
    upsertApplication(r)
    const t = db.teams.find((x) => x.id === r.teamId)
    notify('times', 'Nova candidatura', `${r.user?.username ?? 'Um jogador'} quer entrar no ${t?.name ?? 'time'}.`, {
      link: `/times/${r.teamId}?aba=gestao`,
      actorId: r.userId,
      now: Date.now(),
    })
  })
  s.on('team:request:accepted', ({ teamId, requestId }: { teamId: string; requestId: string }) => {
    const a = db.applications.find((x) => x.id === requestId)
    if (a) Object.assign(a, { status: 'aceita', respondedAt: Date.now() })
    void http<RemoteTeam>(`/teams/${teamId}`).then(upsertTeam).catch(() => undefined)
    const t = db.teams.find((x) => x.id === teamId)
    notify('times', 'Bem-vindo ao time!', `Sua candidatura no ${t?.name ?? 'time'} foi aceita.`, { link: `/times/${teamId}`, now: Date.now() })
  })
  s.on('team:request:declined', ({ teamId, requestId }: { teamId: string; requestId: string }) => {
    const a = db.applications.find((x) => x.id === requestId)
    if (a) Object.assign(a, { status: 'recusada', respondedAt: Date.now() })
    const t = db.teams.find((x) => x.id === teamId)
    notify('times', 'Candidatura recusada', `O ${t?.name ?? 'time'} recusou sua candidatura.`, { link: `/times/${teamId}`, now: Date.now() })
  })
})
