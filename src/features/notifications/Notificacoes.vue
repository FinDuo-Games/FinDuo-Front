<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { BellOff, CheckCheck, Settings } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import LoadingSkeleton from '@/shared/components/LoadingSkeleton.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import NotificationItem from '@/shared/components/NotificationItem.vue'
import Sheet from '@/shared/components/Sheet.vue'
import Toggle from '@/shared/components/Toggle.vue'
import { hasApi } from '@/services/http'
import { disablePush, enablePush, pushState } from '@/services/remote/push'
import { NOTIF_CATEGORIES, type AppNotification, type NotifCategory } from '@/domain/types'
import { useNotifications } from '@/stores/notifications'
import { clock } from '@/services/local/simulator'
import { confirmAction, simulatedLoad } from '@/shared/composables/feedback'

const LABEL: Record<NotifCategory, string> = {
  matches: 'Matches', mensagens: 'Mensagens', curtidas: 'Curtidas', grupos: 'Grupos',
  partidas: 'Partidas', comunidades: 'Comunidades', times: 'Times', feed: 'Feed',
}

const notifs = useNotifications()
const router = useRouter()
const cat = ref<NotifCategory | undefined>()
const prefsOpen = ref(false)

const shown = computed(() => notifs.list(cat.value).slice().sort((a, b) => b.at - a.at))
const fresh = computed(() => shown.value.filter((n) => !n.read))
const older = computed(() => shown.value.filter((n) => n.read))
const unreadIn = (c: NotifCategory) => notifs.items.filter((n) => n.category === c && !n.read).length
const hasRead = computed(() => notifs.items.some((n) => n.read))

function open(n: AppNotification) {
  notifs.markRead(n.id)
  if (n.link) router.push(n.link)
}
async function clearRead() {
  if (await confirmAction({ title: 'Limpar notificações lidas?', body: 'As que você já viu somem daqui.', confirm: 'Limpar', danger: true })) notifs.clearRead()
}

const load = simulatedLoad()
</script>

<template>
  <AppHeader title="Notificações" back :bell="false">
    <button class="icon-btn" aria-label="Marcar todas como lidas" :disabled="!notifs.unread" @click="notifs.markAllRead(cat)"><CheckCheck :size="22" aria-hidden="true" /></button>
    <button class="icon-btn" aria-label="Preferências de notificação" @click="prefsOpen = true"><Settings :size="22" aria-hidden="true" /></button>
  </AppHeader>

  <main v-if="load.loading" class="page"><LoadingSkeleton variant="list" :rows="6" /></main>
  <main v-else class="page">
    <div class="chips chips--scroll" role="group" aria-label="Categorias">
      <button type="button" class="chip" :aria-pressed="!cat" @click="cat = undefined">Todas<span v-if="notifs.unread" class="chip-count">{{ notifs.unread }}</span></button>
      <button v-for="c in NOTIF_CATEGORIES" :key="c" type="button" class="chip" :aria-pressed="cat === c" @click="cat = c">
        {{ LABEL[c] }}<span v-if="unreadIn(c)" class="chip-count">{{ unreadIn(c) }}</span>
      </button>
    </div>

    <template v-if="shown.length">
      <section v-if="fresh.length" class="section">
        <h2 class="section-title">Novas</h2>
        <ul class="item-list">
          <NotificationItem v-for="n in fresh" :key="n.id" :n="n" :now="clock.coarse" @open="open(n)" @remove="notifs.remove(n.id)" />
        </ul>
      </section>
      <section v-if="older.length" class="section">
        <h2 class="section-title">Anteriores</h2>
        <ul class="item-list">
          <NotificationItem v-for="n in older" :key="n.id" :n="n" :now="clock.coarse" @open="open(n)" @remove="notifs.remove(n.id)" />
        </ul>
      </section>
      <button v-if="hasRead" class="btn btn--ghost btn--sm clear" @click="clearRead">Limpar lidas</button>
    </template>
    <EmptyState v-else :icon="BellOff" title="Nada por aqui" :text="cat ? `Sem notificações de ${LABEL[cat]}.` : 'Matches, mensagens e convites vão aparecer aqui.'">
      <button v-if="cat" class="btn btn--ghost" @click="cat = undefined">Ver todas</button>
    </EmptyState>
  </main>

  <Sheet :open="prefsOpen" title="Preferências" subtitle="Escolha o que avisar" @close="prefsOpen = false">
    <div class="form">
      <Toggle
        v-for="c in NOTIF_CATEGORIES" :key="c" :model-value="notifs.prefs[c]" :label="LABEL[c]"
        @update:model-value="(v: boolean) => notifs.setPref(c, v)"
      />
      <template v-if="hasApi">
        <Toggle
          :model-value="pushState.enabled" label="Push neste aparelho"
          description="Avisa de matches e mensagens com o app fechado. As escolhas acima também valem pro push."
          :disabled="pushState.busy || !pushState.supported"
          @update:model-value="(v: boolean) => (v ? enablePush() : disablePush())"
        />
        <p v-if="pushState.error" class="hint" role="alert">{{ pushState.error }}</p>
      </template>
      <p v-else class="hint">Push no celular chega com o servidor. Por enquanto as notificações ficam neste aparelho.</p>
    </div>
  </Sheet>
</template>

<style scoped>
.chip { display: inline-flex; align-items: center; gap: 6px; }
.chip-count { min-width: 1.2rem; height: 1.2rem; padding: 0 5px; display: inline-grid; place-items: center; border-radius: var(--radius-full); background: var(--color-brand); color: var(--color-on-brand); font-size: 0.6875rem; font-weight: 700; }
.chip[aria-pressed='true'] .chip-count { background: var(--color-bg); color: var(--color-text); }
.clear { justify-self: center; }
</style>
