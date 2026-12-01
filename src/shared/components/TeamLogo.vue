<script setup lang="ts">
import MediaImg from '@/shared/components/MediaImg.vue'
import type { Team } from '@/domain/types'

/** Logo do time: foto (Plus) ou emoji sobre a cor do time. */
withDefaults(defineProps<{ team: Pick<Team, 'emoji' | 'color' | 'logoMedia' | 'tag'>; size?: number }>(), { size: 48 })
</script>

<template>
  <span class="logo" :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${size * 0.5}px`, '--c': team.color }" aria-hidden="true">
    <MediaImg v-if="team.logoMedia" :id="team.logoMedia" />
    <template v-else>{{ team.emoji }}</template>
  </span>
</template>

<style scoped>
.logo { flex: none; display: grid; place-items: center; overflow: hidden; border-radius: 30%; background: radial-gradient(circle at 30% 20%, color-mix(in srgb, var(--c) 80%, #fff 20%), color-mix(in srgb, var(--c) 70%, #000 30%)); box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.18); }
</style>
