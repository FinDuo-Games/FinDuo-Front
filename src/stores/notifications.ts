/** Central de notificações. */
import { defineStore } from 'pinia'
import { computed } from 'vue'
import { db } from '@/services/local/db'
import { notificationsService } from '@/services/notifications.service'

export const useNotifications = defineStore('notifications', () => ({
  ...notificationsService,
  items: computed(() => db.notifications),
  unread: computed(() => db.notifications.filter((n) => !n.read).length),
  prefs: computed(() => db.notificationPrefs),
}))
