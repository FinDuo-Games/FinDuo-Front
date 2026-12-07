<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { RefreshCw, Tag } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import SectionTabs from '@/shared/components/SectionTabs.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import LoadingSkeleton from '@/shared/components/LoadingSkeleton.vue'
import AdSlot from '@/shared/components/AdSlot.vue'
import DealCard from '@/features/deals/DealCard.vue'
import { SOCIAL_TABS } from '@/app/nav'
import { dealsService, type DealsBundle } from '@/services/deals.service'
import { GEAR, amazonSearch, relFor } from '@/domain/affiliate'

const FILTERS = [
  { id: 'promocoes', label: 'Promoções' },
  { id: 'gratis', label: 'Grátis' },
  { id: 'lancamentos', label: 'Lançamentos' },
  { id: 'lojas', label: 'Outras lojas' },
] as const
type Filter = (typeof FILTERS)[number]['id']

const route = useRoute()
const router = useRouter()
const filter = computed<Filter>(() => (FILTERS.some((f) => f.id === route.query.ver) ? (route.query.ver as Filter) : 'promocoes'))
const setFilter = (ver: Filter) => router.replace({ query: { ...route.query, ver } })

const data = ref<DealsBundle | null>(null)
const error = ref('')
const loading = ref(true)

async function load(force = false) {
  loading.value = true
  const r = await dealsService.list(force)
  loading.value = false
  if (r.ok) {
    data.value = r.value
    error.value = ''
  } else error.value = r.error
}
onMounted(() => load())

const sections = computed(() => {
  const d = data.value
  if (!d) return []
  switch (filter.value) {
    case 'gratis':
      return [
        { title: 'Grátis agora', items: d.freeNow },
        { title: 'Grátis na próxima semana', items: d.freeNext },
      ]
    case 'lancamentos':
      return [
        { title: 'Acabaram de sair', items: d.newReleases },
        { title: 'Em breve', items: d.comingSoon, soon: true },
      ]
    case 'lojas':
      return [{ title: 'Outras lojas (preços em US$)', items: d.otherStores }]
    default:
      return [
        { title: 'Promoções da Steam', items: d.steamSpecials },
        { title: 'Mais vendidos', items: d.topSellers.filter((i) => i.discount > 0) },
      ]
  }
})
</script>

<template>
  <AppHeader title="Ofertas" sub="Promoções, lançamentos e grátis">
    <button class="icon-btn" aria-label="Atualizar ofertas" :disabled="loading" @click="load(true)"><RefreshCw :size="20" aria-hidden="true" /></button>
  </AppHeader>
  <SectionTabs label="Seção social" :items="SOCIAL_TABS" />

  <main class="page">
    <div class="chips chips--scroll" aria-label="Tipo de oferta">
      <button v-for="f in FILTERS" :key="f.id" type="button" class="chip" :aria-pressed="filter === f.id" @click="setFilter(f.id)">{{ f.label }}</button>
    </div>

    <LoadingSkeleton v-if="loading && !data" variant="card" :rows="4" />
    <EmptyState v-else-if="error && !data" :icon="Tag" title="Ofertas indisponíveis" :text="error" />

    <template v-else>
      <template v-for="(s, i) in sections" :key="s.title">
        <section v-if="s.items.length" class="block">
          <h2 class="block-title">{{ s.title }}</h2>
          <div class="grid">
            <DealCard v-for="item in s.items" :key="item.id" :deal="item" :soon="'soon' in s && s.soon" />
          </div>
        </section>
        <AdSlot v-if="i === 0" />
      </template>
      <EmptyState v-if="sections.every((s) => !s.items.length)" :icon="Tag" title="Nada por aqui agora" text="Volte mais tarde: as lojas mudam as ofertas todo dia." compact />

      <section class="block">
        <h2 class="block-title">Setup pro squad</h2>
        <div class="gear">
          <a v-for="g in GEAR" :key="g.name" class="gear-item" :href="amazonSearch(g.term).url" target="_blank" :rel="relFor(amazonSearch(g.term))">
            <strong>{{ g.name }}</strong>
            <small>{{ g.note }}</small>
          </a>
        </div>
      </section>

      <p class="disclosure">
        Alguns links são de afiliados: a loja pode pagar uma comissão ao FinDuo, sem custo extra pra você.
        Preços e datas mudam sem aviso. Confira na loja.
      </p>
    </template>
  </main>
</template>

<style scoped>
.block { display: flex; flex-direction: column; gap: var(--space-sm); }
.block-title { margin: 0; font-size: var(--text-lg); }
.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-sm); }
.gear { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-xs); }
.gear-item {
  display: flex; flex-direction: column; gap: 2px; padding: var(--space-sm);
  background: var(--color-surface-2); border: 1px solid var(--color-line); border-radius: var(--radius-md);
  color: inherit; text-decoration: none;
}
.gear-item:hover { border-color: var(--color-brand); }
.gear-item small { color: var(--color-muted); }
.disclosure { margin: 0; font-size: var(--text-xs); color: var(--color-muted); }
</style>
