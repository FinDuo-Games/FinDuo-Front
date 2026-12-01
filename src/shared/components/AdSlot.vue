<script setup lang="ts">
import { onMounted } from 'vue'

/** Bloco de anúncio do Google AdSense. Sem VITE_ADSENSE_CLIENT, mostra um espaço reservado. */
const props = withDefaults(defineProps<{ adSlot?: string }>(), { adSlot: import.meta.env.VITE_ADSENSE_SLOT_DEALS ?? "" })
const client = import.meta.env.VITE_ADSENSE_CLIENT ?? ''
const enabled = !!(client && props.adSlot)

type AdWindow = Window & { adsbygoogle?: unknown[] }

onMounted(() => {
  if (!enabled) return
  const w = window as AdWindow
  if (!document.querySelector('script[data-adsense]')) {
    const s = document.createElement('script')
    s.async = true
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`
    s.crossOrigin = 'anonymous'
    s.dataset.adsense = '1'
    document.head.appendChild(s)
  }
  ;(w.adsbygoogle = w.adsbygoogle || []).push({})
})
</script>

<template>
  <aside class="ad" aria-label="Publicidade">
    <ins
      v-if="enabled"
      class="adsbygoogle"
      style="display: block"
      :data-ad-client="client"
      :data-ad-slot="adSlot"
      data-ad-format="auto"
      data-full-width-responsive="true"
    />
    <p v-else class="ad-placeholder">Espaço de anúncio · configure o AdSense no .env</p>
  </aside>
</template>

<style scoped>
.ad { min-height: 5rem; display: grid; }
.ad-placeholder {
  margin: 0; display: grid; place-items: center; min-height: 5rem;
  border: 1px dashed var(--color-line-strong); border-radius: var(--radius-md);
  color: var(--color-muted); font-size: var(--text-xs);
}
</style>
