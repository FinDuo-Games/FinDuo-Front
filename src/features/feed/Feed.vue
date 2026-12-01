<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Bookmark, Newspaper, PenSquare } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import SectionTabs from '@/shared/components/SectionTabs.vue'
import PostCard from '@/shared/components/PostCard.vue'
import PostComposer from '@/shared/components/PostComposer.vue'
import ShareSheet from '@/shared/components/ShareSheet.vue'
import ReportSheet from '@/shared/components/ReportSheet.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import LoadingSkeleton from '@/shared/components/LoadingSkeleton.vue'
import { SOCIAL_TABS } from '@/app/nav'
import { GAMES, gameById } from '@/domain/games'
import { POST_KINDS, type PostKind } from '@/domain/types'
import { KIND_LABEL } from '@/services/feed.service'
import { clock } from '@/services/local/simulator'
import { useFeed } from '@/stores/social'
import { simulatedLoad } from '@/shared/composables/feedback'
import { cascade } from '@/shared/lib/motion'

const feed = useFeed()
const route = useRoute()
const router = useRouter()
const load = simulatedLoad(400)

/* filtros na URL: ?jogo=valorant&tipo=clipe&salvos=1 */
const game = computed(() => (typeof route.query.jogo === 'string' && gameById(route.query.jogo) ? route.query.jogo : ''))
const kind = computed(() => (POST_KINDS.includes(route.query.tipo as PostKind) ? (route.query.tipo as PostKind) : undefined))
const saved = computed(() => route.query.salvos === '1')
const setQ = (patch: Record<string, string | undefined>) => router.replace({ query: { ...route.query, ...patch } })

const posts = computed(() => feed.list({ game: game.value || undefined, kind: kind.value, saved: saved.value }))
const listEl = ref<HTMLElement | null>(null)
watch(() => load.loading, () => setTimeout(() => listEl.value && cascade([...listEl.value.children]), 0))

const composer = ref(false)
const editing = ref<string | undefined>()
const sharing = ref<string | null>(null)
const reporting = ref<string | null>(null)
function edit(id: string) {
  editing.value = id
  composer.value = true
}
function closeComposer() {
  composer.value = false
  editing.value = undefined
}
</script>

<template>
  <AppHeader title="Feed">
    <button class="btn btn--sm" @click="composer = true"><PenSquare :size="16" aria-hidden="true" /> Publicar</button>
  </AppHeader>
  <SectionTabs label="Seção social" :items="SOCIAL_TABS" />

  <main class="page">
    <div class="filters">
      <div class="chips chips--scroll" aria-label="Filtrar por jogo">
        <button type="button" class="chip" :aria-pressed="!game && !saved" @click="setQ({ jogo: undefined, salvos: undefined })">Todos</button>
        <button type="button" class="chip" :aria-pressed="saved" @click="setQ({ salvos: saved ? undefined : '1' })"><Bookmark :size="13" aria-hidden="true" /> Salvos</button>
        <button v-for="g in GAMES" :key="g.id" type="button" class="chip" :aria-pressed="game === g.id" @click="setQ({ jogo: game === g.id ? undefined : g.id })">{{ g.name }}</button>
      </div>
      <div class="chips chips--scroll" aria-label="Filtrar por tipo">
        <button v-for="k in POST_KINDS" :key="k" type="button" class="chip chip--sm" :aria-pressed="kind === k" @click="setQ({ tipo: kind === k ? undefined : k })">{{ KIND_LABEL[k] }}</button>
      </div>
    </div>

    <LoadingSkeleton v-if="load.loading" variant="card" :rows="3" />
    <div v-else-if="posts.length" ref="listEl" class="posts">
      <PostCard v-for="p in posts" :key="p.id" :post="p" :now="clock.coarse" @share="sharing = p.id" @edit="edit(p.id)" @report="reporting = p.id" />
    </div>
    <EmptyState v-else :icon="saved ? Bookmark : Newspaper" :title="saved ? 'Nada salvo ainda' : 'Nada por aqui'" :text="saved ? 'Toque no marcador de um post pra guardar aqui.' : 'Seja o primeiro: mostre um clipe, uma conquista ou chame a galera pra jogar.'">
      <button class="btn" @click="composer = true">Publicar</button>
      <button v-if="game || kind || saved" class="btn btn--ghost" @click="router.replace({ query: {} })">Limpar filtros</button>
    </EmptyState>
  </main>

  <PostComposer :open="composer" :edit-id="editing" @close="closeComposer" />
  <ShareSheet :open="!!sharing" :post-id="sharing ?? ''" @close="sharing = null" />
  <ReportSheet :open="!!reporting" target="publicacao" :target-id="reporting ?? ''" label="publicação" @close="reporting = null" />
</template>

<style scoped>
.filters { display: grid; gap: var(--space-xs); }
.chip { display: inline-flex; align-items: center; gap: 5px; }
.chip--sm { min-height: 1.875rem; font-size: var(--text-xs); }
.posts { display: grid; gap: var(--space-sm); }
</style>
