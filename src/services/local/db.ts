/**
 * Banco local do FinDuo: um objeto reativo que é a fonte da verdade enquanto não existe back.
 * Só os serviços (`services/*.service.ts`) mudam esse objeto. Ele é salvo no localStorage (`finduo:v2`).
 */
import { reactive, watch } from 'vue'
import { availabilityFromPeriods } from '@/domain/availability'
import { DEFAULT_PRIVACY } from '@/domain/privacy'
import { uid } from '@/domain/hash'
import {
  ME, NOTIF_CATEGORIES,
  type Account, type AppNotification, type Application, type ChatMessage, type Community, type Conversation,
  type Decision, type Group, type IntegrationId, type IntegrationState, type NotifCategory, type Party,
  type Post, type Presence, type PrivacySettings, type Profile, type Report, type Review, type Team, type UserId,
} from '@/domain/types'
import type { GroupSize, Schedule, Vibe } from '@/domain/games'
import { CARDS } from '@/mocks/cards'
import { createWorld } from '@/mocks/world'
import { readJson, removeKey, writeJson } from '@/services/local/storage'

export interface SimJob {
  id: string
  kind: string
  payload: Record<string, string>
  due: number
}

export interface DbState {
  version: 2
  seededAt: number
  account: Account | null
  me: Profile
  decisions: Record<string, Decision>
  history: string[]
  conversations: Conversation[]
  favorites: UserId[]
  presence: { status: Presence; game?: string; since: number }
  group: Group | null
  parties: Party[]
  communities: Community[]
  teams: Team[]
  applications: Application[]
  posts: Post[]
  reviews: Review[]
  notifications: AppNotification[]
  notificationPrefs: Record<NotifCategory, boolean>
  privacy: PrivacySettings
  blocked: UserId[]
  reports: Report[]
  integrations: Record<IntegrationId, IntegrationState>
  sims: SimJob[]
}

export const DB_KEY = 'finduo:v2'
export const LEGACY_KEY = 'finduo:v1'

export function defaultProfile(): Profile {
  return {
    tag: '',
    platform: 'PC',
    region: '',
    mic: true,
    vibe: 'Competitivo',
    schedule: ['Noite'],
    games: [{ game: 'valorant', rank: 'Ouro', role: 'Iniciador' }],
    bio: '',
    photos: [],
    interests: [],
    styles: ['Competitivo', 'Comunicativo'],
    goals: ['Duo fixo', 'Squad'],
    ids: {},
    availability: availabilityFromPeriods(['Noite', 'Fim de semana']),
    hours: {},
  }
}

/** Dados pessoais "do zero" (conta nova). */
export function personalState(now = Date.now()) {
  return {
    me: defaultProfile(),
    decisions: {} as Record<string, Decision>,
    history: [] as string[],
    conversations: [] as Conversation[],
    favorites: [] as UserId[],
    presence: { status: 'online' as Presence, since: now },
    group: null as Group | null,
    blocked: [] as UserId[],
    reports: [] as Report[],
    integrations: { discord: { linked: false }, steam: { linked: false }, riot: { linked: false } } as Record<IntegrationId, IntegrationState>,
  }
}

/** Mundo de demonstração (o que "Restaurar dados de demonstração" recria). */
export function worldState(now = Date.now()) {
  const w = createWorld(now)
  return { ...w, applications: [] as Application[], sims: [] as SimJob[], seededAt: now }
}

export function freshState(now = Date.now()): DbState {
  return {
    version: 2,
    account: null,
    ...personalState(now),
    ...worldState(now),
    notificationPrefs: Object.fromEntries(NOTIF_CATEGORIES.map((c) => [c, true])) as Record<NotifCategory, boolean>,
    privacy: { ...DEFAULT_PRIVACY },
  }
}

/* ---------- migração do v1 ---------- */

interface V1 {
  account?: Account | null
  profile?: Partial<Profile> & { schedule?: Schedule[] }
  decisions?: Record<string, Decision>
  history?: string[]
  matches?: { cardId: string; at: number; unread: number; messages: { from: 'me' | 'them'; text: string; at: number }[] }[]
  lobby?: { game: string; size: GroupSize; vibe: Vibe; note: string; invited: string[]; declined?: string[] } | null
}

export function migrateV1(old: V1, now = Date.now()): Partial<DbState> {
  const base = defaultProfile()
  const p = old.profile ?? {}
  const me: Profile = {
    ...base,
    ...p,
    styles: p.styles ?? [],
    goals: p.goals ?? [],
    ids: p.ids ?? {},
    hours: p.hours ?? {},
    availability: p.availability ?? availabilityFromPeriods(p.schedule ?? base.schedule),
  }
  const conversations: Conversation[] = (old.matches ?? []).map((m) => {
    const them = CARDS.find((c) => c.id === m.cardId)?.members[0]?.id ?? 'u0'
    return {
      id: m.cardId,
      kind: 'match',
      peerId: m.cardId,
      at: m.at,
      unread: m.unread,
      messages: m.messages.map<ChatMessage>((x, i) => ({
        id: `v1_${m.cardId}_${i}`,
        from: x.from === 'me' ? ME : them,
        kind: 'text',
        text: x.text,
        at: x.at,
        status: 'lida',
        simulated: x.from === 'them' || undefined,
      })),
    }
  })
  const l = old.lobby
  const group: Group | null = l
    ? {
        id: uid('g'), name: 'Meu grupo', game: l.game, size: l.size, vibe: l.vibe, note: l.note,
        goal: 'Jogar casualmente', visibility: 'privado', leaderId: ME, moderators: [],
        invited: l.invited, declined: l.declined ?? [], inviteCode: uid('inv').slice(-6).toUpperCase(),
        history: [{ at: now, type: 'criado', text: 'Grupo trazido da versão anterior' }], messages: [], createdAt: now,
      }
    : null
  return {
    account: old.account ? { ...old.account, onboarded: old.account.onboarded ?? true, plan: old.account.plan ?? 'free' } : null,
    me,
    decisions: old.decisions ?? {},
    history: old.history ?? [],
    conversations,
    group,
  }
}

/* ---------- carga ---------- */

function load(now = Date.now()): DbState {
  const fresh = freshState(now)
  const saved = readJson<Partial<DbState>>(DB_KEY)
  if (saved && saved.version === 2) {
    return {
      ...fresh,
      ...saved,
      me: { ...defaultProfile(), ...saved.me },
      privacy: { ...DEFAULT_PRIVACY, ...saved.privacy },
      notificationPrefs: { ...fresh.notificationPrefs, ...saved.notificationPrefs },
      integrations: { ...fresh.integrations, ...saved.integrations },
      /* mensagem que ficou "enviando" quando a página fechou já foi gravada localmente */
      conversations: (saved.conversations ?? []).map((c) => ({ ...c, messages: c.messages.map((m) => (m.status === 'enviando' ? { ...m, status: 'enviada' } : m)) })),
    }
  }
  const legacy = readJson<V1>(LEGACY_KEY)
  return legacy ? { ...fresh, ...migrateV1(legacy, now) } : fresh
}

export const db = reactive<DbState>(load()) as DbState

/* ---------- persistência ---------- */

let timer: ReturnType<typeof setTimeout> | undefined
export function saveNow() {
  clearTimeout(timer)
  writeJson(DB_KEY, db)
}
watch(db, () => {
  clearTimeout(timer)
  timer = setTimeout(saveNow, 150)
}, { deep: true })
if (typeof window !== 'undefined') window.addEventListener('pagehide', saveNow)

/** Troca todo o estado (mantendo o mesmo objeto reativo, pra quem já está olhando pra ele). */
export function replaceDb(next: DbState) {
  for (const k of Object.keys(db) as (keyof DbState)[]) if (!(k in next)) delete (db as Partial<DbState>)[k]
  Object.assign(db, next)
}

/** Recria o mundo de demonstração. Conta, perfil, matches e conversas continuam. */
export function resetDemo(now = Date.now()) {
  Object.assign(db, worldState(now))
}

/** Conta nova: dados pessoais do zero, mundo de demonstração novinho. */
export function resetPersonal(now = Date.now()) {
  Object.assign(db, personalState(now), worldState(now))
}

/** Apaga tudo deste aparelho (inclui a sessão e o v1). */
export function wipeAll(now = Date.now()) {
  replaceDb(freshState(now))
  removeKey(LEGACY_KEY)
  saveNow()
}
