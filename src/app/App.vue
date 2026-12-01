<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { CalendarClock, Flame, MessageCircle, UserRound, UsersRound } from 'lucide-vue-next'
import FeedbackHost from '@/shared/components/FeedbackHost.vue'
import AppStatusBar from '@/shared/components/AppStatusBar.vue'
import { useChat } from '@/stores/chat'
import { usePartiesStore } from '@/stores/parties'
import { useCommunities } from '@/stores/social'
import { bounce, page } from '@/shared/lib/motion'
import { startSimulator } from '@/services/local/simulator'
import { prefetchTabs, type Section } from '@/app/router'

const chat = useChat()
const parties = usePartiesStore()
const communities = useCommunities()
const route = useRoute()
const fullscreen = computed(() => !route.matched.length || !!route.meta.full)

const tabs = computed<{ to: string; section: Section; label: string; icon: unknown; badge: number }[]>(() => [
  { to: '/', section: 'descobrir', label: 'Descobrir', icon: Flame, badge: 0 },
  { to: '/partidas', section: 'partidas', label: 'Partidas', icon: CalendarClock, badge: parties.badge },
  { to: '/comunidades', section: 'comunidades', label: 'Comunidades', icon: UsersRound, badge: communities.invites.length },
  { to: '/matches', section: 'matches', label: 'Matches', icon: MessageCircle, badge: chat.badge },
  { to: '/perfil', section: 'perfil', label: 'Perfil', icon: UserRound, badge: 0 },
])
const isCurrent = (s: Section) => route.meta.section === s

onMounted(() => {
  startSimulator()
  prefetchTabs()
})
</script>

<template>
  <div class="shell" :class="{ 'shell--full': fullscreen, 'shell--wide': route.meta.wide }">
    <RouterView v-slot="{ Component, route: r }">
      <Transition :css="false" @enter="page.enter" @leave="page.leave">
        <div :key="r.path" class="view" :data-route="String(r.name)">
          <component :is="Component" />
        </div>
      </Transition>
    </RouterView>
    <nav v-if="!fullscreen" class="tabbar" aria-label="Navegação principal">
      <RouterLink
        v-for="t in tabs"
        :key="t.section"
        :to="t.to"
        class="tab"
        :aria-current="isCurrent(t.section) ? 'page' : undefined"
        @click="bounce(($event.currentTarget as HTMLElement).querySelector('.tab-icon'), 1.25)"
      >
        <span class="tab-icon">
          <component :is="t.icon" :size="22" :stroke-width="isCurrent(t.section) ? 2.4 : 1.9" aria-hidden="true" />
          <span v-if="t.badge > 0" class="badge">{{ t.badge > 99 ? '99+' : t.badge }}<span class="visually-hidden"> novidades</span></span>
        </span>
        <span class="tab-label">{{ t.label }}</span>
      </RouterLink>
    </nav>
    <FeedbackHost />
    <AppStatusBar />
  </div>
</template>

<style>
.shell {
  position: relative;
  overflow-x: clip;
  max-width: var(--app-width);
  margin: 0 auto;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  padding-bottom: var(--tabbar-space);
  background: var(--color-bg);
}
@media (min-width: 40rem) {
  body { background: radial-gradient(60rem 40rem at 50% -10%, color-mix(in srgb, var(--color-brand) 14%, transparent), transparent 70%), #050506; }
  .shell { box-shadow: 0 0 0 1px var(--color-line); }
}
.shell--full { padding-bottom: 0; }
/* landing: largura toda, sem a moldura da coluna do app */
.shell--wide { max-width: none; box-shadow: none !important; }
.view { position: relative; flex: 1; display: flex; flex-direction: column; min-height: 0; }

/* barra de abas: uma pílula preta flutuando, sem borda, só com sombra */
.tabbar {
  position: fixed;
  z-index: 20;
  left: 50%;
  bottom: calc(env(safe-area-inset-bottom) + var(--tabbar-gap));
  translate: -50% 0;
  width: min(calc(100% - 2 * var(--space-sm)), calc(var(--app-width) - 2 * var(--space-sm)));
  height: var(--tabbar-h);
  padding: 5px;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 2px;
  background: #000;
  border: 0;
  border-radius: calc(var(--radius-btn) + 6px);
  box-shadow: 0 10px 30px rgb(0 0 0 / 0.6);
}
.tab {
  display: grid;
  place-items: center;
  align-content: center;
  gap: 1px;
  min-width: 0;
  border-radius: var(--radius-btn);
  color: #8a8a94;
  text-decoration: none;
  font-size: 0.625rem;
  font-weight: 500;
  transition: color var(--dur-micro), background-color var(--dur-short) var(--ease-out);
}
.tab-label { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.59rem; letter-spacing: -0.01em; }
.tab:hover { color: #e4e4e7; }
.tab[aria-current="page"] { color: #fff; font-weight: 700; background: color-mix(in srgb, var(--color-brand) 28%, transparent); }
.tab[aria-current="page"] .tab-icon { color: var(--color-brand-2); }
.tab:focus { outline: none; }
.tab:focus-visible { outline: 2px solid var(--color-brand-2); outline-offset: -2px; }
.tab-icon { position: relative; display: grid; }
/* só a contagem da barra: a classe é global e não pode vazar pros selos de outras telas */
.tabbar .badge {
  position: absolute; top: -4px; right: -10px;
  min-width: 18px; height: 18px; padding: 0 5px;
  display: grid; place-items: center;
  border-radius: var(--radius-full);
  background: var(--color-brand); color: #fff;
  box-shadow: 0 0 0 2px #000;
  font-size: 0.6875rem; font-weight: 700; line-height: 1;
}
@media (max-width: 22rem) {
  .tab-label { font-size: 0.5625rem; }
}
</style>
