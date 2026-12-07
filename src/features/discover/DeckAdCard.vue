<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Sparkles, X } from 'lucide-vue-next'
import AdSlot from '@/shared/components/AdSlot.vue'
import { dealsService, formatPrice, type DealItem } from '@/services/deals.service'
import { AD_EVERY } from '@/domain/plans'

/** Card de anúncio que entra no deck do plano grátis. Mostra uma oferta de jogo e o bloco do AdSense. */
const emit = defineEmits<{ close: []; upgrade: [] }>()

const deal = ref<DealItem | null>(null)
const closeBtn = ref<HTMLButtonElement | null>(null)

onMounted(async () => {
  closeBtn.value?.focus()
  const r = await dealsService.list()
  if (!r.ok) return
  const pool = r.value.steamSpecials.length ? r.value.steamSpecials : r.value.freeNow
  deal.value = pool[Math.floor(Math.random() * pool.length)] ?? null
})
</script>

<template>
  <article class="ad-card" role="dialog" aria-modal="false" aria-label="Anúncio">
    <header class="ad-head">
      <span class="ad-label">Patrocinado</span>
      <button ref="closeBtn" class="icon-btn close" aria-label="Fechar anúncio e continuar" @click="emit('close')"><X :size="20" aria-hidden="true" /></button>
    </header>

    <RouterLink v-if="deal?.steamAppId" :to="`/ofertas/jogo/${deal.steamAppId}`" class="deal">
      <img :src="deal.image" :alt="deal.title" width="616" height="353" />
      <div class="deal-info">
        <p class="deal-title">{{ deal.title }}</p>
        <p class="deal-price">
          <span v-if="deal.discount > 0" class="tag">-{{ deal.discount }}%</span>
          <strong>{{ deal.free ? 'Grátis' : formatPrice(deal.price, deal.currency) }}</strong>
          <span class="muted">· chama o squad e joga junto</span>
        </p>
      </div>
    </RouterLink>

    <AdSlot />

    <div class="ad-actions">
      <button class="btn btn--block" @click="emit('close')">Continuar no deck</button>
      <button class="btn btn--ghost btn--block" @click="emit('upgrade')"><Sparkles :size="16" aria-hidden="true" /> Tirar anúncios com o Plus</button>
      <p class="muted small">No grátis, um anúncio aparece a cada {{ AD_EVERY }} perfis.</p>
    </div>
  </article>
</template>

<style scoped>
.ad-card {
  position: absolute; inset: calc(var(--topbar-h) + env(safe-area-inset-top) + var(--space-xs)) var(--space-sm) calc(var(--tabbar-space) + var(--space-xs));
  z-index: 20; display: flex; flex-direction: column; gap: var(--space-sm); overflow-y: auto;
  padding: var(--space-md); border-radius: var(--radius-xl);
  background: var(--color-surface); border: 1px solid var(--color-line-strong); box-shadow: var(--shadow-card);
}
.ad-head { display: flex; align-items: center; justify-content: space-between; }
.ad-label { font-size: var(--text-xs); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--color-muted); }
.deal { display: flex; flex-direction: column; gap: var(--space-xs); color: inherit; text-decoration: none; }
.deal img { width: 100%; height: auto; aspect-ratio: 616 / 353; object-fit: cover; border-radius: var(--radius-md); background: var(--color-surface-2); }
.deal-title { margin: 0; font-weight: 700; font-size: var(--text-lg); }
.deal-price { margin: 0; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.tag { background: var(--color-brand); color: var(--color-on-brand); font-weight: 800; padding: 1px 6px; border-radius: 6px; font-size: var(--text-sm); }
.ad-actions { margin-top: auto; display: flex; flex-direction: column; gap: var(--space-xs); }
.muted { color: var(--color-muted); font-size: var(--text-sm); }
.small { margin: 0; text-align: center; font-size: var(--text-xs); }
</style>
