<script setup lang="ts">
import { computed } from 'vue'
import Avatar from '@/shared/components/Avatar.vue'

/** As vagas do grupo: fotos de quem já está e círculos tracejados pras vagas livres. */
const props = withDefaults(
  defineProps<{ size: number; members: { id: string; tag: string; photo?: string }[]; youSeat?: boolean; px?: number }>(),
  { px: 40 },
)

const free = computed(() => Math.max(0, props.size - props.members.length))
</script>

<template>
  <div class="slots" role="img" :aria-label="`${members.length} de ${size} vagas ocupadas, ${free} livre${free === 1 ? '' : 's'}`">
    <Avatar v-for="m in members" :key="m.id" :name="m.tag" :photo="m.photo" :size="px" class="seat" />
    <span
      v-for="i in free" :key="`f${i}`"
      class="seat seat--free"
      :class="{ 'seat--you': youSeat && i === 1 }"
      :style="{ width: `${px}px`, height: `${px}px` }"
    >{{ youSeat && i === 1 ? 'você' : '+' }}</span>
  </div>
</template>

<style scoped>
.slots { display: flex; flex-wrap: wrap; gap: var(--space-xs); }
.seat--free {
  flex: none;
  display: grid; place-items: center;
  border-radius: 50%;
  border: 1.5px dashed rgb(255 255 255 / 0.4);
  color: rgb(255 255 255 / 0.7);
  font-size: var(--text-md);
  font-weight: 500;
}
.seat--you { border-style: solid; border-color: var(--color-brand-2); color: var(--color-text); font-size: var(--text-xs); font-weight: 600; }
</style>
