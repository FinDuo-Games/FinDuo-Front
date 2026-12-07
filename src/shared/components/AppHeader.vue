<script setup lang="ts">
import { useRouter } from 'vue-router'
import { Bell, ChevronLeft } from 'lucide-vue-next'
import { useNotifications } from '@/stores/notifications'

/** Topo das telas: voltar (opcional), título, ações (slot) e o sino das notificações. */
const props = withDefaults(defineProps<{ title: string; back?: boolean | string; bell?: boolean; sub?: string }>(), { bell: true })
const notifs = useNotifications()
const router = useRouter()
function goBack() {
  if (typeof props.back === 'string') router.push(props.back)
  else if (window.history.state?.back) router.back()
  else router.push('/')
}
</script>

<template>
  <header class="topbar app-header" :class="{ 'app-header--back': back }">
    <button v-if="back" class="icon-btn" aria-label="Voltar" @click="goBack"><ChevronLeft :size="26" aria-hidden="true" /></button>
    <div class="titles">
      <h1>{{ title }}</h1>
      <p v-if="sub" class="sub">{{ sub }}</p>
    </div>
    <div class="actions">
      <slot />
      <RouterLink v-if="bell" to="/notificacoes" class="icon-btn bell" :aria-label="notifs.unread ? `Notificações (${notifs.unread} não lidas)` : 'Notificações'">
        <Bell :size="22" aria-hidden="true" />
        <span v-if="notifs.unread" class="bell-badge" aria-hidden="true">{{ notifs.unread > 9 ? '9+' : notifs.unread }}</span>
      </RouterLink>
    </div>
  </header>
</template>

<style scoped>
.app-header--back { padding-left: var(--space-xs); justify-content: flex-start; }
.titles { flex: 1; min-width: 0; }
/* título nunca quebra no meio da palavra: corta com reticências e, em tela estreita, desce um tamanho */
.titles h1 { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; overflow-wrap: normal; }
@media (max-width: 22.5rem) { .titles h1 { font-size: var(--text-lg); } }
.app-header--back h1 { font-size: var(--text-lg); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sub { color: var(--color-muted); font-size: var(--text-xs); }
.actions { flex: none; display: flex; align-items: center; gap: var(--space-2xs); }
.bell-badge { position: absolute; top: 2px; right: 0; min-width: 17px; height: 17px; padding: 0 4px; display: grid; place-items: center; border-radius: var(--radius-full); background: var(--color-brand); color: var(--color-on-brand); font-size: 0.625rem; font-weight: 800; box-shadow: 0 0 0 2px var(--color-bg); }
</style>
