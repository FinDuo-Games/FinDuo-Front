<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Check, Plus, Search, SearchX, UsersRound, X } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import SectionTabs from '@/shared/components/SectionTabs.vue'
import CommunityCard from '@/shared/components/CommunityCard.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import LoadingSkeleton from '@/shared/components/LoadingSkeleton.vue'
import { SOCIAL_TABS } from '@/app/nav'
import { GAMES, gameLabel } from '@/domain/games'
import { ME, type Community } from '@/domain/types'
import { CATEGORIES, roleOf, type CommunityRole } from '@/services/communities.service'
import { useCommunities } from '@/stores/social'
import { feedback, simulatedLoad } from '@/shared/composables/feedback'
import { cascade } from '@/shared/lib/motion'

const communities = useCommunities()
const load = simulatedLoad()

const ROLE_LABEL: Record<CommunityRole, string> = { dono: 'Dono', admin: 'Admin', moderador: 'Moderador', membro: 'Membro' }

const q = ref('')
const category = ref<string | undefined>()
const game = ref<string | undefined>()

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const matchesQuery = (c: Community) => {
  const t = norm(q.value.trim())
  return !t || norm(c.name).includes(t) || norm(c.description).includes(t)
}

const invites = computed(() => communities.invites.filter(matchesQuery))
const mine = computed(() => communities.joined.filter(matchesQuery))
const discover = computed(() =>
  communities.all
    .filter((c) => !c.members.includes(ME) && !c.invites.includes(ME) && matchesQuery(c))
    .filter((c) => !category.value || c.categories.includes(category.value))
    .filter((c) => !game.value || c.game === game.value)
    .sort((a, b) => b.members.length - a.members.length),
)
const filtering = computed(() => !!(q.value.trim() || category.value || game.value))

const roleLabel = (c: Community) => {
  const r = roleOf(c, ME)
  return r ? ROLE_LABEL[r] : undefined
}
const discoverStatus = (c: Community) => (c.requests.includes(ME) ? 'Pedido enviado' : c.visibility === 'privada' ? 'Privada' : undefined)

function clear() { q.value = ''; category.value = undefined; game.value = undefined }

const listEl = ref<HTMLElement | null>(null)
watch(() => load.loading, () => setTimeout(() => listEl.value && cascade(listEl.value.querySelectorAll('.cascade')), 0))
</script>

<template>
  <AppHeader title="Comunidades">
    <RouterLink to="/comunidades/nova" class="btn btn--sm"><Plus :size="16" aria-hidden="true" /> Criar</RouterLink>
  </AppHeader>
  <SectionTabs label="Seção social" :items="SOCIAL_TABS" />

  <main class="page">
    <label class="search">
      <Search :size="16" aria-hidden="true" />
      <span class="visually-hidden">Buscar comunidades</span>
      <input v-model="q" type="search" class="input" placeholder="Buscar por nome ou descrição" autocomplete="off" />
    </label>

    <LoadingSkeleton v-if="load.loading" variant="card" :rows="3" />

    <div v-else ref="listEl" class="stack-lg">
      <section v-if="invites.length" class="section" aria-labelledby="com-convites">
        <div class="section-head">
          <h2 id="com-convites" class="section-title">Convites</h2>
          <span class="count-badge">{{ invites.length }}</span>
        </div>
        <div v-for="c in invites" :key="c.id" class="cascade block">
          <CommunityCard :community="c" status="Convite" />
          <div class="actions">
            <button class="btn btn--ghost btn--sm" @click="feedback(communities.declineInvite(c.id), 'Convite recusado.')"><X :size="16" aria-hidden="true" /> Recusar</button>
            <button class="btn btn--sm" @click="feedback(communities.acceptInvite(c.id), `Você entrou em ${c.name}!`)"><Check :size="16" aria-hidden="true" /> Aceitar</button>
          </div>
        </div>
      </section>

      <section v-if="mine.length || !filtering" class="section" aria-labelledby="com-minhas">
        <h2 id="com-minhas" class="section-title">Minhas comunidades</h2>
        <div v-if="mine.length" class="stack">
          <div v-for="c in mine" :key="c.id" class="cascade"><CommunityCard :community="c" :status="roleLabel(c)" /></div>
        </div>
        <EmptyState v-else :icon="UsersRound" compact title="Você ainda não está em nenhuma" text="Entre numa comunidade abaixo ou crie a sua.">
          <RouterLink to="/comunidades/nova" class="btn btn--sm">Criar comunidade</RouterLink>
        </EmptyState>
      </section>

      <section class="section" aria-labelledby="com-descobrir">
        <h2 id="com-descobrir" class="section-title">Descobrir</h2>
        <div class="chips chips--scroll" role="group" aria-label="Categoria">
          <button type="button" class="chip" :aria-pressed="!category" @click="category = undefined">Todas</button>
          <button v-for="c in CATEGORIES" :key="c" type="button" class="chip" :aria-pressed="category === c" @click="category = category === c ? undefined : c">{{ c }}</button>
        </div>
        <div class="chips chips--scroll" role="group" aria-label="Jogo">
          <button type="button" class="chip" :aria-pressed="!game" @click="game = undefined">Todos os jogos</button>
          <button v-for="g in GAMES" :key="g.id" type="button" class="chip" :aria-pressed="game === g.id" :title="gameLabel(g.id)" @click="game = game === g.id ? undefined : g.id">{{ g.name }}</button>
        </div>
        <div v-if="discover.length" class="stack">
          <div v-for="c in discover" :key="c.id" class="cascade"><CommunityCard :community="c" :status="discoverStatus(c)" /></div>
        </div>
        <EmptyState v-else :icon="SearchX" compact :title="filtering ? 'Nada com esses filtros' : 'Você já está em todas'" :text="filtering ? 'Tente outra busca ou limpe os filtros.' : 'Que tal criar uma comunidade nova?'">
          <button v-if="filtering" class="btn btn--ghost btn--sm" @click="clear">Limpar filtros</button>
          <RouterLink v-else to="/comunidades/nova" class="btn btn--sm">Criar comunidade</RouterLink>
        </EmptyState>
      </section>
    </div>
  </main>
</template>

<style scoped>
.search { position: relative; display: block; }
.search svg { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--color-muted); pointer-events: none; }
.search .input { padding-left: 2.25rem; }
.stack-lg { display: grid; gap: var(--space-lg); }
.block { display: grid; gap: var(--space-xs); }
.actions { display: flex; justify-content: flex-end; gap: var(--space-xs); }
</style>
