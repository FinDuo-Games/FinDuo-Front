<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { MessageCircle, Radio, Star, UserPlus, Users, MapPinOff } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import SectionTabs from '@/shared/components/SectionTabs.vue'
import PlayerCard from '@/shared/components/PlayerCard.vue'
import StatusIndicator from '@/shared/components/StatusIndicator.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import LoadingSkeleton from '@/shared/components/LoadingSkeleton.vue'
import InviteSheet from '@/shared/components/InviteSheet.vue'
import { DISCOVER_TABS } from '@/app/nav'
import { gameLabel } from '@/domain/games'
import { PRESENCES, type Presence, type UserId } from '@/domain/types'
import { availabilityService, PRESENCE_LABEL } from '@/services/availability.service'
import { useFinduo } from '@/stores/finduo'
import { useChat } from '@/stores/chat'
import { bounce, cascade } from '@/shared/lib/motion'
import { feedback, simulatedLoad, toast } from '@/shared/composables/feedback'
import { pref } from '@/services/local/storage'

const store = useFinduo()
const chat = useChat()
const router = useRouter()
const load = simulatedLoad(380)

/* meu status (sem localização: só o status) */
const myGames = computed(() => store.profile.games.map((g) => g.game))
function setStatus(s: Presence) {
  store.setPresence(s, s === 'procurando' ? store.presence.game ?? myGames.value[0] : undefined)
  toast(`Seu status agora: ${PRESENCE_LABEL[s]}.`)
}

/* filtros lembrados neste aparelho */
const game = ref<string>(pref.get('agora:jogo', ''))
const samePlatform = ref<boolean>(pref.get('agora:plataforma', false))
const includeOnline = ref<boolean>(pref.get('agora:online', true))
const onlyFavs = ref(false)
watch([game, samePlatform, includeOnline], () => {
  pref.set('agora:jogo', game.value)
  pref.set('agora:plataforma', samePlatform.value)
  pref.set('agora:online', includeOnline.value)
})

const list = computed(() =>
  availabilityService.lookingNow({
    game: game.value || undefined,
    platform: samePlatform.value ? store.profile.platform : undefined,
    includeOnline: includeOnline.value,
    favorites: onlyFavs.value,
  }),
)
const lookingCount = computed(() => list.value.filter((x) => x.user.presence === 'procurando').length)

const listEl = ref<HTMLElement | null>(null)
watch(() => load.loading, () => setTimeout(() => listEl.value && cascade(listEl.value.querySelectorAll('li')), 0))

function talk(id: UserId) {
  const r = chat.startDm(id)
  if (feedback(r)) router.push(`/matches/${r.value}`)
}
function fav(id: UserId, e: Event) {
  bounce(e.currentTarget as Element)
  toast(store.toggleFavorite(id) ? 'Salvo nos favoritos.' : 'Tirado dos favoritos.')
}
const inviting = ref<UserId | null>(null)
</script>

<template>
  <AppHeader title="Descobrir" />
  <SectionTabs label="Seção descobrir" :items="DISCOVER_TABS" />

  <main class="page">
    <section class="panel panel--brand me-status" aria-labelledby="status-title">
      <div class="section-head">
        <h2 id="status-title" class="title">Bora jogar agora?</h2>
        <StatusIndicator :status="store.presence.status" label />
      </div>
      <p class="muted small">Seu status aparece pros outros. A gente nunca usa sua localização.</p>
      <div class="chips" role="radiogroup" aria-label="Seu status">
        <button v-for="s in PRESENCES" :key="s" type="button" role="radio" class="chip" :aria-checked="store.presence.status === s" :aria-pressed="store.presence.status === s" @click="setStatus(s)">
          {{ PRESENCE_LABEL[s] }}
        </button>
      </div>
      <label v-if="store.presence.status === 'procurando' && myGames.length" class="field">
        <span>Procurando em</span>
        <select class="input" :value="store.presence.game" @change="store.setPresence('procurando', ($event.target as HTMLSelectElement).value)">
          <option v-for="g in myGames" :key="g" :value="g">{{ gameLabel(g) }}</option>
        </select>
      </label>
    </section>

    <section class="section" aria-labelledby="now-title">
      <div class="section-head">
        <h2 id="now-title" class="section-title"><Radio :size="14" aria-hidden="true" /> {{ lookingCount }} procurando agora</h2>
        <RouterLink to="/disponibilidade" class="link-btn small">Minha agenda</RouterLink>
      </div>
      <div class="chips chips--scroll" aria-label="Jogo">
        <button type="button" class="chip" :aria-pressed="!game" @click="game = ''">Todos</button>
        <button v-for="g in myGames" :key="g" type="button" class="chip" :aria-pressed="game === g" @click="game = g">{{ gameLabel(g) }}</button>
      </div>
      <div class="chips">
        <button type="button" class="chip" :aria-pressed="includeOnline" @click="includeOnline = !includeOnline">Incluir quem está online</button>
        <button type="button" class="chip" :aria-pressed="samePlatform" @click="samePlatform = !samePlatform">Só {{ store.profile.platform }}</button>
        <button type="button" class="chip" :aria-pressed="onlyFavs" @click="onlyFavs = !onlyFavs"><Star :size="13" aria-hidden="true" /> Favoritos</button>
      </div>

      <LoadingSkeleton v-if="load.loading" :rows="4" />
      <ul v-else-if="list.length" ref="listEl" class="item-list">
        <li v-for="x in list" :key="x.user.id">
          <PlayerCard :user="x.user" :score="x.compat.score" :favorite="store.favorites.includes(x.user.id)" :reason="x.compat.reasons[0]" :game="game || x.user.lookingFor">
            <button class="icon-btn" :class="{ 'is-fav': store.favorites.includes(x.user.id) }" :aria-pressed="store.favorites.includes(x.user.id)" :aria-label="`Favoritar ${x.user.tag}`" @click="fav(x.user.id, $event)"><Star :size="18" aria-hidden="true" /></button>
            <button class="icon-btn" :aria-label="`Convidar ${x.user.tag}`" @click="inviting = x.user.id"><UserPlus :size="18" aria-hidden="true" /></button>
            <button class="icon-btn icon-btn--brand" :aria-label="`Conversar com ${x.user.tag}`" @click="talk(x.user.id)"><MessageCircle :size="18" aria-hidden="true" /></button>
          </PlayerCard>
        </li>
      </ul>
      <EmptyState v-else :icon="Users" title="Ninguém disponível com esses filtros" text="Tire um filtro, ou crie uma partida e deixe quem chegar pedir pra entrar." compact>
        <button class="btn btn--ghost btn--sm" @click="game = ''; onlyFavs = false; samePlatform = false; includeOnline = true">Limpar filtros</button>
        <RouterLink to="/partidas/nova" class="btn btn--sm">Criar partida</RouterLink>
      </EmptyState>
      <p class="muted xsmall privacy"><MapPinOff :size="13" aria-hidden="true" /> Status de demonstração: os jogadores daqui são fictícios e o status deles é fixo.</p>
    </section>
  </main>

  <InviteSheet :open="!!inviting" :user-id="inviting ?? ''" @close="inviting = null" />
</template>

<style scoped>
.title { font-size: var(--text-xl); }
.me-status { gap: var(--space-sm); }
.section-title { display: inline-flex; align-items: center; gap: 5px; }
.is-fav { color: var(--color-undo); }
.is-fav svg { fill: currentColor; }
.icon-btn--brand { color: var(--color-brand-2); }
.privacy { display: flex; align-items: center; gap: 5px; }
</style>
