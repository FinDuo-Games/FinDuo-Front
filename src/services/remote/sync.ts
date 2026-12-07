/**
 * Remote sync: keeps the local db (`services/local/db.ts`) as a synchronous cache of the API.
 * Pull on sign-in, write-through push on every change, realtime updates over socket.io.
 * Screens and service contracts stay synchronous.
 */
import { reactive, watch, type WatchStopHandle } from 'vue'
import { io, type Socket } from 'socket.io-client'
import { ME, type UserId } from '@/domain/types'
import { API_URL, hasApi, http, HttpError, setAuthToken } from '@/services/http'
import { db, defaultProfile, freshState, type DbState } from '@/services/local/db'
import { readJson, removeKey, writeJson } from '@/services/local/storage'
import { toast } from '@/shared/composables/feedback'

/** Teams and applications use the `/teams` API (`services/remote/teams.ts`), not generic docs. */
export const SHARED = ['parties', 'communities', 'posts', 'reviews'] as const
export type SharedKey = (typeof SHARED)[number]

export const PERSONAL = [
  'account', 'me', 'decisions', 'history', 'conversations', 'favorites', 'presence', 'group',
  'notifications', 'notificationPrefs', 'privacy', 'blocked', 'reports', 'integrations',
] as const satisfies readonly (keyof DbState)[]

const TOKEN_KEY = 'finduo:token'
const PUSH_DELAY_MS = 800

interface RemoteDoc {
  collection: SharedKey
  id: string
  ownerId: string
  data: { id: string }
  deleted: boolean
  updatedAt: string
  by?: string
}

interface RemoteUser {
  id: string
  username: string
  avatarUrl?: string | null
}

export const session = reactive({
  userId: null as string | null,
  online: false,
  syncing: false,
  lastError: '' as string,
})

/** Real players met through shared documents (id -> public profile). */
export const remoteUsers = reactive<Record<string, RemoteUser>>({})

const snapshot = new Map<string, string>()
let personalHash = ''
let stopWatch: WatchStopHandle | null = null
let pushTimer: ReturnType<typeof setTimeout> | undefined
let socket: Socket | null = null
const pendingUsers = new Set<string>()
const socketHooks: ((s: Socket) => void)[] = []
const syncedHooks: (() => Promise<void> | void)[] = []

/** Registers socket listeners; runs for every new connection. */
export function onSocket(fn: (s: Socket) => void) {
  socketHooks.push(fn)
  if (socket) fn(socket)
}

/** Runs after every successful pull. */
export function onSynced(fn: () => Promise<void> | void) {
  syncedHooks.push(fn)
}

/* ---------- token ---------- */

export function storedToken(): string | null {
  return readJson<string>(TOKEN_KEY)
}

function saveToken(token: string | null) {
  setAuthToken(token)
  if (token) writeJson(TOKEN_KEY, token)
  else removeKey(TOKEN_KEY)
}

function userIdFromToken(token: string): string | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return typeof payload.sub === 'string' ? payload.sub : null
  } catch {
    return null
  }
}

/* ---------- id mapping: local `ME` <-> real user id ---------- */

function mapIds<T>(value: T, from: string, to: string): T {
  if (value === from) return to as T
  if (Array.isArray(value)) return value.map((v) => mapIds(v, from, to)) as T
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) out[k === from ? to : k] = mapIds(v, from, to)
    return out as T
  }
  return value
}

const toRemote = <T>(v: T) => (session.userId ? mapIds(v, ME, session.userId) : v)
const toLocal = <T>(v: T) => (session.userId ? mapIds(v, session.userId, ME) : v)
const keyOf = (col: SharedKey, id: string) => `${col}/${id}`
const hash = (v: unknown) => JSON.stringify(v)

function personalOf(): Record<string, unknown> {
  return Object.fromEntries(PERSONAL.map((k) => [k, db[k]]))
}

/* ---------- auth ---------- */

export async function remoteSignIn(email: string, password: string, nick?: string, birthDate?: string): Promise<{ isNew: boolean }> {
  const isNew = !!nick?.trim()
  const res = isNew
    ? await http<{ accessToken: string }>('/auth/register', {
        method: 'POST',
        json: { email: email.trim().toLowerCase(), password, username: usernameOf(nick!), birthDate },
      })
    : await http<{ accessToken: string }>('/auth/login', { method: 'POST', json: { email: email.trim().toLowerCase(), password } })
  saveToken(res.accessToken)
  session.userId = userIdFromToken(res.accessToken)
  return { isNew }
}

export function usernameOf(nick: string): string {
  const clean = nick.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 20)
  return clean.length >= 3 ? clean : `${clean}___`.slice(0, 3)
}

/** Resume a saved session on app start. */
export async function resumeSession(): Promise<boolean> {
  if (!hasApi) return false
  const token = storedToken()
  if (!token) return false
  setAuthToken(token)
  session.userId = userIdFromToken(token)
  try {
    await startSync()
    return true
  } catch (e) {
    /* expired token or deleted account: back to the sign-in screen */
    if (e instanceof HttpError && e.status === 401) {
      remoteSignOut()
      db.account = null
    }
    return false
  }
}

export function remoteSignOut() {
  stopSync()
  saveToken(null)
  session.userId = null
}

/* ---------- pull ---------- */

export async function startSync() {
  if (!hasApi || !session.userId) return
  stopSync()
  session.syncing = true
  try {
    await pull()
    startWatch()
    connectSocket()
    await Promise.all(syncedHooks.map((fn) => fn()))
    session.lastError = ''
  } catch (e) {
    session.lastError = e instanceof Error ? e.message : String(e)
    throw e
  } finally {
    session.syncing = false
  }
}

async function pull() {
  const state = await http<{ data: Record<string, unknown> | null }>('/sync/state')
  if (state.data) {
    const local = toLocal(state.data) as Partial<DbState>
    for (const k of PERSONAL) if (k in local) (db as unknown as Record<string, unknown>)[k] = local[k]
    normalizePersonal()
  }
  const lists = await Promise.all(SHARED.map((c) => http<RemoteDoc[]>(`/sync/docs?collection=${c}`)))
  snapshot.clear()
  SHARED.forEach((col, i) => {
    const remote = new Map(lists[i].map((d) => [d.id, toLocal(d.data)]))
    const merged = [
      ...(db[col] as { id: string }[]).filter((x) => !remote.has(x.id)),
      ...remote.values(),
    ]
    ;(db as unknown as Record<string, unknown>)[col] = merged
    for (const d of merged) snapshot.set(keyOf(col, d.id), hash(d))
    for (const d of lists[i]) rememberOwner(d.ownerId)
  })
  personalHash = hash(personalOf())
  if (!state.data) await pushPersonal(true)
}

/** Server state may come from an older client: fill missing fields with defaults. */
function normalizePersonal() {
  const fresh = freshState()
  const base = defaultProfile()
  db.me = { ...base, ...db.me }
  if (!db.me.availability?.week) db.me.availability = base.availability
  db.me.availability.exceptions ??= []
  for (const k of ['games', 'photos', 'interests', 'styles', 'goals', 'schedule'] as const) {
    if (!Array.isArray(db.me[k])) (db.me as unknown as Record<string, unknown>)[k] = base[k]
  }
  db.privacy = { ...fresh.privacy, ...db.privacy }
  db.notificationPrefs = { ...fresh.notificationPrefs, ...db.notificationPrefs }
  db.integrations = { ...fresh.integrations, ...db.integrations }
  db.presence = { ...fresh.presence, ...db.presence }
  for (const k of ['decisions', 'history', 'conversations', 'favorites', 'notifications', 'blocked', 'reports'] as const) {
    const empty = fresh[k]
    if (Array.isArray(empty) ? !Array.isArray(db[k]) : typeof db[k] !== 'object' || db[k] === null) {
      ;(db as unknown as Record<string, unknown>)[k] = empty
    }
  }
}

/* ---------- push ---------- */

function startWatch() {
  stopWatch = watch(() => [personalOf(), ...SHARED.map((c) => db[c])], schedulePush, { deep: true })
}

function schedulePush() {
  clearTimeout(pushTimer)
  pushTimer = setTimeout(() => void push(), PUSH_DELAY_MS)
}

export async function flush() {
  clearTimeout(pushTimer)
  await push()
}

async function push() {
  if (!session.userId) return
  try {
    await pushPersonal()
    await pushShared()
    session.lastError = ''
  } catch (e) {
    session.lastError = e instanceof Error ? e.message : String(e)
  }
}

async function pushPersonal(force = false) {
  const data = personalOf()
  const h = hash(data)
  if (!force && h === personalHash) return
  personalHash = h
  await http('/sync/state', { method: 'PUT', json: { data: toRemote(data) } })
}

async function pushShared() {
  const jobs: Promise<unknown>[] = []
  for (const col of SHARED) {
    const seen = new Set<string>()
    for (const doc of db[col] as { id: string }[]) {
      const k = keyOf(col, doc.id)
      seen.add(k)
      const h = hash(doc)
      if (snapshot.get(k) === h) continue
      snapshot.set(k, h)
      jobs.push(
        http(`/sync/docs/${col}/${encodeURIComponent(doc.id)}`, { method: 'PUT', json: { data: toRemote(doc) } }).catch((e) => {
          if (e instanceof HttpError && e.status === 403) return restoreDoc(col, doc.id)
          throw e
        }),
      )
    }
    for (const k of [...snapshot.keys()]) {
      if (!k.startsWith(`${col}/`) || seen.has(k)) continue
      snapshot.delete(k)
      const id = k.slice(col.length + 1)
      /* demo docs never reached the server: 404 is expected; 403 = not the author, so it comes back */
      jobs.push(
        http(`/sync/docs/${col}/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch((e) =>
          e instanceof HttpError && e.status === 403 ? restoreDoc(col, id) : undefined,
        ),
      )
    }
  }
  await Promise.all(jobs)
}

/** The server refused a change: show its version again and tell the user. */
async function restoreDoc(col: SharedKey, id: string) {
  snapshot.delete(keyOf(col, id))
  const list = db[col] as { id: string }[]
  try {
    const d = await http<RemoteDoc>(`/sync/docs/${col}/${encodeURIComponent(id)}`)
    applyRemote({ ...d, collection: col })
  } catch {
    const i = list.findIndex((x) => x.id === id)
    if (i >= 0) list.splice(i, 1)
  }
  toast('Essa mudança não foi aceita. Alguém mexeu ao mesmo tempo ou você não tem permissão.', 'erro')
}

/* ---------- realtime ---------- */

function connectSocket() {
  const token = storedToken()
  if (!token || socket) return
  socket = io(API_URL, { auth: { token }, transports: ['websocket'] })
  socket.on('connect', () => (session.online = true))
  socket.on('disconnect', () => (session.online = false))
  socket.on('doc:changed', (d: RemoteDoc) => applyRemote(d))
  for (const fn of socketHooks) fn(socket)
}

export function applyRemote(d: RemoteDoc) {
  if (!(SHARED as readonly string[]).includes(d.collection)) return
  rememberOwner(d.ownerId)
  const list = db[d.collection] as { id: string }[]
  const k = keyOf(d.collection, d.id)
  const i = list.findIndex((x) => x.id === d.id)
  if (d.deleted) {
    snapshot.delete(k)
    if (i >= 0) list.splice(i, 1)
    return
  }
  const local = toLocal(d.data)
  if (snapshot.get(k) === hash(local)) return
  snapshot.set(k, hash(local))
  if (i >= 0) list.splice(i, 1, local)
  else list.unshift(local)
}

export function stopSync() {
  stopWatch?.()
  stopWatch = null
  clearTimeout(pushTimer)
  socket?.disconnect()
  socket = null
  session.online = false
  snapshot.clear()
  personalHash = ''
}

/* ---------- real players ---------- */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isRemoteId = (id: UserId) => UUID.test(id)

function rememberOwner(id: string) {
  if (id && id !== session.userId) void ensureUser(id)
}

/** Loads a real player's public profile once; `remoteUsers` updates reactively. */
export async function ensureUser(id: UserId) {
  if (!hasApi || !isRemoteId(id) || remoteUsers[id] || pendingUsers.has(id)) return
  pendingUsers.add(id)
  try {
    const u = await http<RemoteUser>(`/users/${id}`)
    remoteUsers[id] = { id: u.id, username: u.username, avatarUrl: u.avatarUrl }
  } catch {
    /* unknown or deleted player: keep the generic name */
  } finally {
    pendingUsers.delete(id)
  }
}
