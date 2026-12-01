<script setup lang="ts">
import { computed, watch } from 'vue'
import { ImageOff } from 'lucide-vue-next'
import { loadMedia, mediaCache } from '@/services/local/media'

/** Imagem guardada no IndexedDB (chat, feed, capas). */
const props = defineProps<{ id: string; alt?: string }>()
const url = computed(() => mediaCache.get(props.id))
watch(() => props.id, (id) => { if (id && !mediaCache.has(id)) void loadMedia(id) }, { immediate: true })
</script>

<template>
  <img v-if="url" :src="url" :alt="alt ?? ''" class="media" draggable="false" />
  <span v-else class="media media--missing" role="img" :aria-label="alt || 'Imagem indisponível neste aparelho'">
    <ImageOff :size="22" aria-hidden="true" />
  </span>
</template>

<style scoped>
.media { display: block; width: 100%; height: 100%; object-fit: cover; }
.media--missing { display: grid; place-items: center; min-height: 6rem; background: var(--color-surface-2); color: var(--color-muted); }
</style>
