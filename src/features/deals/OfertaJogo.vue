<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ExternalLink, Megaphone, Tag } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import LoadingSkeleton from '@/shared/components/LoadingSkeleton.vue'
import AdSlot from '@/shared/components/AdSlot.vue'
import { dealsService, formatPrice, type GameDetails } from '@/services/deals.service'
import { feedService } from '@/services/feed.service'
import { storeLinksFor, relFor } from '@/domain/affiliate'
import { feedback } from '@/shared/composables/feedback'

const props = defineProps<{ id: string }>()
const router = useRouter()
const game = ref<GameDetails | null>(null)
const error = ref('')
const loading = ref(true)

onMounted(async () => {
  const id = Number(props.id)
  if (!Number.isInteger(id) || id <= 0) {
    error.value = 'Jogo não encontrado.'
    loading.value = false
    return
  }
  const r = await dealsService.game(id)
  loading.value = false
  if (r.ok) game.value = r.value
  else error.value = r.error
})

const links = computed(() => (game.value ? storeLinksFor(game.value.title, game.value.steamAppId) : []))

/* comunidade: chama a galera pro jogo direto no feed */
function callSquad() {
  const g = game.value
  if (!g) return
  const price = g.free ? 'de graça' : g.discount > 0 ? `com ${g.discount}% off (${formatPrice(g.price)})` : formatPrice(g.price)
  const r = feedService.create({
    kind: 'procurando',
    text: `${g.title} está ${price} na Steam. Quem pega pra jogar junto?`,
    link: `https://store.steampowered.com/app/${g.steamAppId}`,
  })
  if (feedback(r, 'Publicado no feed')) router.push('/feed')
}
</script>

<template>
  <AppHeader :title="game?.title ?? 'Oferta'" back="/ofertas" :bell="false" />

  <main class="page">
    <LoadingSkeleton v-if="loading" variant="detail" />
    <EmptyState v-else-if="!game" :icon="Tag" title="Jogo indisponível" :text="error" />

    <template v-else>
      <img class="cover" :src="game.image" :alt="game.title" width="460" height="215" />

      <div class="price-row">
        <span v-if="game.free" class="tag tag--free">Grátis pra jogar</span>
        <template v-else-if="game.price !== undefined">
          <span v-if="game.discount > 0" class="tag">-{{ game.discount }}%</span>
          <s v-if="game.discount > 0" class="old">{{ formatPrice(game.originalPrice) }}</s>
          <strong class="price">{{ formatPrice(game.price) }}</strong>
          <span class="muted">na Steam</span>
        </template>
        <span v-else class="tag tag--soon">Preço não anunciado</span>
      </div>

      <p class="desc">{{ game.description }}</p>

      <div class="chips">
        <span v-for="g in game.genres" :key="g" class="chip chip--static">{{ g }}</span>
        <span v-if="game.releaseDate" class="chip chip--static">{{ game.comingSoon ? 'Lança' : 'Lançado' }} {{ game.releaseDate }}</span>
        <span v-if="game.metacritic" class="chip chip--static">Metacritic {{ game.metacritic }}</span>
      </div>

      <button class="btn btn--lg btn--block" @click="callSquad"><Megaphone :size="18" aria-hidden="true" /> Chamar o squad no feed</button>

      <section class="block">
        <h2 class="block-title">Onde comprar</h2>
        <a v-for="l in links" :key="l.store" class="store" :href="l.url" target="_blank" :rel="relFor(l)">
          <span>{{ l.store }}</span>
          <ExternalLink :size="16" aria-hidden="true" />
        </a>
        <p class="disclosure">Compare o preço antes de comprar. Lojas parceiras podem pagar comissão ao FinDuo.</p>
      </section>

      <div v-if="game.screenshots.length" class="shots">
        <img v-for="s in game.screenshots" :key="s" :src="s" :alt="`Imagem de ${game.title}`" loading="lazy" />
      </div>

      <AdSlot />
    </template>
  </main>
</template>

<style scoped>
.cover { width: 100%; height: auto; border-radius: var(--radius-md); }
.price-row { display: flex; align-items: center; gap: var(--space-xs); flex-wrap: wrap; }
.tag { background: var(--color-brand); color: var(--color-on-brand); font-weight: 800; padding: 2px 8px; border-radius: 6px; font-size: var(--text-sm); }
.tag--free { background: var(--color-pass); color: #fff; }
.tag--soon { background: var(--color-surface-3); color: var(--color-text-2); }
.old { color: var(--color-muted); }
.price { font-size: var(--text-xl); }
.muted { color: var(--color-muted); font-size: var(--text-sm); }
.desc { margin: 0; color: var(--color-text-2); }
.chip--static { cursor: default; }
.block { display: flex; flex-direction: column; gap: var(--space-xs); }
.block-title { margin: 0; font-size: var(--text-lg); }
.store {
  display: flex; justify-content: space-between; align-items: center; padding: var(--space-sm) var(--space-md);
  background: var(--color-surface-2); border: 1px solid var(--color-line); border-radius: var(--radius-md);
  color: inherit; text-decoration: none;
}
.store:hover { border-color: var(--color-brand); }
.shots { display: grid; grid-template-columns: repeat(2, 1fr); gap: var(--space-xs); }
.shots img { width: 100%; border-radius: var(--radius-sm); }
.disclosure { margin: 0; font-size: var(--text-xs); color: var(--color-muted); }
</style>
