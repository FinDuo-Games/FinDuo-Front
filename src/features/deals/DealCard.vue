<script setup lang="ts">
import { computed } from 'vue'
import { formatPrice, type DealItem } from '@/services/deals.service'

const props = defineProps<{ deal: DealItem; soon?: boolean }>()
const d = computed(() => props.deal)
/* jogos da Steam abrem a página interna (onde comprar + chamar o squad); o resto vai pra loja */
const internal = computed(() => !!d.value.steamAppId && d.value.store === 'Steam')
const endsAt = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) : '')
</script>

<template>
  <component
    :is="internal ? 'RouterLink' : 'a'"
    class="deal"
    v-bind="internal ? { to: `/ofertas/jogo/${d.steamAppId}` } : { href: d.url, target: '_blank', rel: 'sponsored nofollow noopener' }"
  >
    <img :src="d.image" :alt="d.title" loading="lazy" width="616" height="353" />
    <div class="body">
      <p class="title">{{ d.title }}</p>
      <div class="meta">
        <template v-if="d.free">
          <span class="tag tag--free">{{ d.startsAt && new Date(d.startsAt) > new Date() ? `Grátis a partir de ${endsAt(d.startsAt)}` : `Grátis até ${endsAt(d.endsAt)}` }}</span>
        </template>
        <template v-else-if="soon || d.price === undefined">
          <span class="tag tag--soon">Em breve</span>
        </template>
        <template v-else>
          <span v-if="d.discount > 0" class="tag">-{{ d.discount }}%</span>
          <s v-if="d.discount > 0 && d.originalPrice" class="old">{{ formatPrice(d.originalPrice, d.currency) }}</s>
          <strong class="price">{{ d.price === 0 ? 'Grátis' : formatPrice(d.price, d.currency) }}</strong>
        </template>
        <span class="store">{{ d.store }}</span>
      </div>
    </div>
  </component>
</template>

<style scoped>
.deal {
  display: flex; flex-direction: column; overflow: hidden;
  background: var(--color-surface); border: 1px solid var(--color-line); border-radius: var(--radius-md);
  color: inherit; text-decoration: none; transition: border-color 0.15s, transform 0.15s;
}
.deal:hover { border-color: var(--color-brand); transform: translateY(-2px); }
img { width: 100%; height: auto; aspect-ratio: 616 / 353; object-fit: cover; background: var(--color-surface-2); }
.body { padding: var(--space-xs) var(--space-sm) var(--space-sm); display: flex; flex-direction: column; gap: var(--space-2xs); flex: 1; }
.title { margin: 0; font-size: var(--text-sm); font-weight: 600; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.meta { margin-top: auto; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: var(--text-xs); }
.tag { background: var(--color-brand); color: var(--color-on-brand); font-weight: 800; padding: 1px 6px; border-radius: 6px; }
.tag--free { background: var(--color-pass); color: #fff; }
.tag--soon { background: var(--color-surface-3); color: var(--color-text-2); }
.old { color: var(--color-muted); }
.price { font-size: var(--text-sm); }
.store { color: var(--color-muted); margin-left: auto; }
</style>
