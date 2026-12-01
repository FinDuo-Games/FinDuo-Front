/**
 * Server moderation: blocks and reports go to the API; moderators get the report queue.
 * Local rules in `privacy.service.ts` still shape the experience; the server enforces them.
 */
import { reactive } from 'vue'
import type { ReportTarget, UserId } from '@/domain/types'
import { hasApi, http, HttpError } from '@/services/http'
import { db } from '@/services/local/db'
import { isRemoteId, onSocket, onSynced, remoteSignOut, session } from '@/services/remote/sync'

export type ReportAction = 'dismiss' | 'remove_content' | 'ban_user'
export type QueueStatus = 'OPEN' | 'DISMISSED' | 'ACTIONED'

export interface QueueItem {
  id: string
  target: ReportTarget
  targetId: string
  context?: string | null
  status: QueueStatus
  action?: string | null
  count: number
  reasons: string[]
  details: string[]
  reporters: string[]
  firstAt: string
  preview: { author: { id: string; username: string; bannedAt: string | null } | null; text: string | null }
}

export const moderation = reactive({
  isAdmin: false,
  /** Set when the server suspends this account. */
  suspended: '' as string,
})

const online = () => hasApi && !!session.userId

export async function blockRemote(userId: UserId) {
  if (!online() || !isRemoteId(userId)) return
  await http(`/moderation/blocks/${userId}`, { method: 'PUT' }).catch(() => undefined)
}

export async function unblockRemote(userId: UserId) {
  if (!online() || !isRemoteId(userId)) return
  await http(`/moderation/blocks/${userId}`, { method: 'DELETE' }).catch(() => undefined)
}

/** Sends a report. A duplicate on the server counts as sent. */
export async function reportRemote(target: ReportTarget, targetId: string, reason: string, details: string, context?: string) {
  if (!online()) return
  try {
    await http('/moderation/reports', { method: 'POST', json: { target, targetId, reason, details, context } })
  } catch (e) {
    if (!(e instanceof HttpError && e.status === 409)) throw e
  }
}

export function fetchQueue(status: QueueStatus = 'OPEN') {
  return http<QueueItem[]>(`/moderation/queue?status=${status}`)
}

export function resolveReport(id: string, action: ReportAction, note?: string) {
  return http<{ resolved: number; banned: string | null }>(`/moderation/reports/${id}`, { method: 'PATCH', json: { action, note } })
}

export function unban(userId: string) {
  return http(`/moderation/bans/${userId}`, { method: 'DELETE' })
}

onSynced(async () => {
  const [me, blocks] = await Promise.all([
    http<{ isAdmin: boolean }>('/moderation/me').catch(() => ({ isAdmin: false })),
    http<{ userId: string }[]>('/moderation/blocks').catch(() => [] as { userId: string }[]),
  ])
  moderation.isAdmin = me.isAdmin
  /* server blocks win: a block made on another device shows here too */
  for (const b of blocks) if (!db.blocked.includes(b.userId)) db.blocked.push(b.userId)
})

onSocket((s) => {
  s.on('account:banned', ({ reason }: { reason?: string }) => {
    moderation.suspended = reason || 'Sua conta foi suspensa pela moderação.'
    remoteSignOut()
    db.account = null
    void import('@/app/router').then(({ router }) => router.replace('/entrar'))
  })
})
