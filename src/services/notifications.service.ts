/** Central de notificações: lista e preferências. Com back, o push no aparelho fica em `services/remote/push.ts`. */
import { uid } from '@/domain/hash'
import type { AppNotification, NotifCategory } from '@/domain/types'
import type { NotificationsService } from '@/services/contracts'
import { db } from '@/services/local/db'

const MAX = 200

export function notify(
  category: NotifCategory,
  title: string,
  body: string,
  opts: { link?: string; actorId?: string; simulated?: boolean; now?: number } = {},
): AppNotification | null {
  if (!db.notificationPrefs[category]) return null
  const n: AppNotification = {
    id: uid('n'), category, title, body, at: opts.now ?? Date.now(), read: false,
    link: opts.link, actorId: opts.actorId, simulated: opts.simulated,
  }
  db.notifications.unshift(n)
  if (db.notifications.length > MAX) db.notifications.length = MAX
  return n
}

export const notificationsService = {
  list: (category?: NotifCategory) => db.notifications.filter((n) => !category || n.category === category),
  unreadCount: () => db.notifications.filter((n) => !n.read).length,
  push: notify,
  markRead(id: string) {
    const n = db.notifications.find((x) => x.id === id)
    if (n) n.read = true
  },
  markAllRead(category?: NotifCategory) {
    for (const n of db.notifications) if (!category || n.category === category) n.read = true
  },
  remove(id: string) {
    db.notifications = db.notifications.filter((n) => n.id !== id)
  },
  clearRead() {
    db.notifications = db.notifications.filter((n) => !n.read)
  },
  setPref(category: NotifCategory, enabled: boolean) {
    db.notificationPrefs[category] = enabled
  },
} satisfies NotificationsService
