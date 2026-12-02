<script setup lang="ts">
import { Bell, CalendarClock, Heart, MessageCircle, Newspaper, Shield, Sparkles, Trash2, Users, UsersRound } from 'lucide-vue-next'
import Avatar from '@/shared/components/Avatar.vue'
import { timeAgo } from '@/domain/time'
import type { AppNotification, NotifCategory } from '@/domain/types'
import { nameOf, photoOf } from '@/services/users.service'

const ICON: Record<NotifCategory, typeof Bell> = {
  matches: Sparkles, mensagens: MessageCircle, curtidas: Heart, grupos: Users,
  partidas: CalendarClock, comunidades: UsersRound, times: Shield, feed: Newspaper,
}

/** Uma notificação: ícone da categoria (ou foto de quem fez), texto, quando, e ações. */
defineProps<{ n: AppNotification; now: number }>()
const emit = defineEmits<{ open: []; remove: [] }>()
</script>

<template>
  <li class="notif" :class="{ 'notif--unread': !n.read }">
    <button class="notif-main" @click="emit('open')">
      <span class="notif-icon">
        <Avatar v-if="n.actorId" :name="nameOf(n.actorId)" :photo="photoOf(n.actorId)" :size="42" />
        <span v-else class="notif-glyph"><component :is="ICON[n.category]" :size="18" aria-hidden="true" /></span>
        <span class="notif-cat"><component :is="ICON[n.category]" :size="11" aria-hidden="true" /></span>
      </span>
      <span class="item-main">
        <span class="notif-title">{{ n.title }}</span>
        <span class="notif-body">{{ n.body }}</span>
        <span class="notif-when">
          {{ timeAgo(n.at, now) }}
          <span v-if="n.simulated" class="demo-tag">simulação</span>
          <span v-else-if="n.demo" class="demo-tag">demonstração</span>
        </span>
      </span>
      <span v-if="!n.read" class="notif-dot"><span class="visually-hidden">Não lida</span></span>
    </button>
    <button class="icon-btn notif-del" :aria-label="`Excluir notificação: ${n.title}`" @click="emit('remove')"><Trash2 :size="16" aria-hidden="true" /></button>
  </li>
</template>

<style scoped>
.notif { display: flex; align-items: center; gap: var(--space-2xs); border-radius: var(--radius-md); }
.notif--unread { background: color-mix(in srgb, var(--color-brand) 9%, transparent); }
.notif-main { flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--space-sm); padding: var(--space-sm); border: 0; background: none; color: inherit; text-align: left; cursor: pointer; border-radius: var(--radius-md); }
.notif-main:hover { background: var(--color-surface); }
.notif-icon { position: relative; flex: none; }
.notif-glyph { width: 42px; height: 42px; display: grid; place-items: center; border-radius: 50%; background: var(--color-surface-2); color: var(--color-brand-2); }
.notif-cat { position: absolute; right: -3px; bottom: -3px; width: 20px; height: 20px; display: grid; place-items: center; border-radius: 50%; background: var(--color-brand); color: var(--color-on-brand); box-shadow: 0 0 0 2px var(--color-bg); }
.notif-title { font-weight: 600; font-size: var(--text-sm); }
.notif-body { color: var(--color-text-2); font-size: var(--text-sm); overflow-wrap: anywhere; }
.notif-when { display: flex; align-items: center; gap: 6px; color: var(--color-muted); font-size: var(--text-xs); }
.notif-dot { flex: none; width: 9px; height: 9px; border-radius: 50%; background: var(--color-brand-2); }
.notif-del { flex: none; color: var(--color-muted); }
</style>
