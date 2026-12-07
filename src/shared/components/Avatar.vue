<script setup lang="ts">
import { computed, ref, watch } from 'vue'

/** Foto redonda; sem foto (ou se a imagem falhar) mostra as iniciais num gradiente. */
const props = withDefaults(defineProps<{ name: string; photo?: string; size?: number; ring?: boolean }>(), { size: 48 })

const failed = ref(false)
watch(() => props.photo, () => (failed.value = false))

const initials = computed(() => props.name.replace(/[^\p{L}\p{N} ]/gu, '').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '?')
const hue = computed(() => [...props.name].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 360)
</script>

<template>
  <span
    class="avatar"
    :class="{ 'avatar--ring': ring }"
    :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${size * 0.38}px`, '--h': hue }"
    aria-hidden="true"
  >
    <img v-if="photo && !failed" :src="photo" alt="" loading="lazy" decoding="async" draggable="false" @error="failed = true" />
    <template v-else>{{ initials }}</template>
  </span>
</template>

<style scoped>
.avatar {
  flex: none;
  display: grid; place-items: center;
  border-radius: 50%;
  overflow: hidden;
  font-weight: 700;
  color: #fff;
  background: linear-gradient(135deg, hsl(var(--h) 0% 26%), #111111);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.08);
}
.avatar img { width: 100%; height: 100%; object-fit: cover; display: block; }
.avatar--ring { box-shadow: 0 0 0 2px var(--color-bg), 0 0 0 4px var(--color-brand-2); }
</style>
