<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Flame, MessageCircle, Users, UserRound } from 'lucide-vue-next'
import { useFinduo } from '@/stores/finduo'
import { bounce, page } from '@/shared/lib/motion'

const store = useFinduo()
const route = useRoute()
const fullscreen = computed(() => ['chat', 'editar', 'entrar', 'onboarding'].includes(String(route.name)))

const tabs = [
  { to: '/', name: 'descobrir', label: 'Descobrir', icon: Flame },
  { to: '/matches', name: 'matches', label: 'Matches', icon: MessageCircle },
  { to: '/grupo', name: 'grupo', label: 'Grupo', icon: Users },
  { to: '/perfil', name: 'perfil', label: 'Perfil', icon: UserRound },
]
const isCurrent = (name: string) => route.name === name || (name === 'matches' && route.name === 'chat') || (name === 'perfil' && route.name === 'editar')
</script>

<template>
  <div class="shell" :class="{ 'shell--full': fullscreen }">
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
        :key="t.name"
        :to="t.to"
        class="tab"
        @click="bounce(($event.currentTarget as HTMLElement).querySelector('.tab-icon'), 1.25)"
        :aria-current="isCurrent(t.name) ? 'page' : undefined"
      >
        <span class="tab-icon">
          <component :is="t.icon" :size="22" :stroke-width="isCurrent(t.name) ? 2.4 : 1.9" aria-hidden="true" />
          <span v-if="t.name === 'matches' && store.unreadTotal > 0" class="badge">
            {{ store.unreadTotal }}<span class="visually-hidden"> mensagens novas</span>
          </span>
        </span>
        <span class="tab-label">{{ t.label }}</span>
      </RouterLink>
    </nav>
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
.view { position: relative; flex: 1; display: flex; flex-direction: column; min-height: 0; }

/* barra de abas: uma pílula preta flutuando, sem borda, só com sombra */
.tabbar {
  position: fixed;
  z-index: 20;
  left: 50%;
  bottom: calc(env(safe-area-inset-bottom) + var(--tabbar-gap));
  translate: -50% 0;
  width: min(calc(100% - 2 * var(--space-md)), calc(var(--app-width) - 2 * var(--space-md)));
  height: var(--tabbar-h);
  padding: 6px;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px;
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
  border-radius: var(--radius-btn);
  color: #8a8a94;
  text-decoration: none;
  font-size: 0.6875rem;
  font-weight: 500;
  transition: color var(--dur-micro), background-color var(--dur-short) var(--ease-out);
}
.tab:hover { color: #e4e4e7; }
.tab[aria-current="page"] { color: #fff; font-weight: 700; background: color-mix(in srgb, var(--color-brand) 28%, transparent); }
.tab[aria-current="page"] .tab-icon { color: var(--color-brand-2); }
.tab:focus { outline: none; }
.tab:focus-visible { outline: 2px solid var(--color-brand-2); outline-offset: -2px; }
.tab-icon { position: relative; display: grid; }
.badge {
  position: absolute; top: -4px; right: -10px;
  min-width: 18px; height: 18px; padding: 0 5px;
  display: grid; place-items: center;
  border-radius: var(--radius-full);
  background: var(--color-brand); color: #fff;
  box-shadow: 0 0 0 2px #000;
  font-size: 0.6875rem; font-weight: 700; line-height: 1;
}
</style>
