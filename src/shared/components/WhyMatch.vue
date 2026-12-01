<script setup lang="ts">
import { computed } from 'vue'
import { Check, Lock, TriangleAlert } from 'lucide-vue-next'
import { FACTOR_LABEL, compatLevel, type Compatibility } from '@/domain/compatibility'
import CompatibilityBadge from '@/shared/components/CompatibilityBadge.vue'

/**
 * "Por que vocês combinam?": motivos principais pra todos; nota de cada fator (estatística) no Plus.
 * `dark` = em cima de foto (card do deck).
 */
const props = withDefaults(defineProps<{ compat: Compatibility; plus: boolean; dark?: boolean; limit?: number }>(), { limit: 4 })
const emit = defineEmits<{ upgrade: [] }>()
const level = computed(() => compatLevel(props.compat.score))
const reasons = computed(() => props.compat.reasons.slice(0, props.limit))
</script>

<template>
  <section class="why" :class="{ 'why--dark': dark }" aria-label="Por que vocês combinam?">
    <div class="why-head">
      <h3 class="why-title">Por que vocês combinam?</h3>
      <CompatibilityBadge :score="compat.score" compact />
    </div>
    <p class="why-level">{{ level.label }}</p>
    <ul v-if="reasons.length" class="why-list">
      <li v-for="r in reasons" :key="r"><Check :size="15" :stroke-width="3" aria-hidden="true" /> {{ r }}</li>
    </ul>
    <p v-else class="why-none">Pouca coisa em comum por enquanto.</p>
    <ul v-if="compat.warnings.length" class="why-list why-list--warn">
      <li v-for="w in compat.warnings.slice(0, 2)" :key="w"><TriangleAlert :size="14" aria-hidden="true" /> {{ w }}</li>
    </ul>

    <div v-if="plus" class="bars">
      <div v-for="f in compat.factors" :key="f.key" class="bar-row">
        <span class="bar-label">{{ FACTOR_LABEL[f.key] }}</span>
        <span class="bar" role="meter" :aria-valuenow="Math.round(f.score * 100)" aria-valuemin="0" aria-valuemax="100" :aria-label="FACTOR_LABEL[f.key]">
          <span :style="{ width: `${Math.round(f.score * 100)}%` }" />
        </span>
        <span class="bar-pts">{{ f.points.toFixed(0) }}/{{ f.weight }}</span>
      </div>
    </div>
    <button v-else type="button" class="locked" @click="emit('upgrade')">
      <Lock :size="14" aria-hidden="true" /> Nota de cada fator com o Plus
    </button>
  </section>
</template>

<style scoped>
.why { display: grid; gap: var(--space-xs); padding: var(--space-md); border-radius: var(--radius-lg); background: var(--color-surface); border: 1px solid var(--color-line); }
.why--dark { background: rgb(255 255 255 / 0.08); border-color: rgb(255 255 255 / 0.12); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
.why-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-sm); }
.why-title { font-size: var(--text-sm); font-weight: 700; }
.why-level { font-size: var(--text-xs); color: var(--color-muted); margin-top: -4px; }
.why--dark .why-level { color: rgb(255 255 255 / 0.6); }
.why-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; font-size: var(--text-sm); }
.why-list li { display: flex; gap: 8px; align-items: flex-start; }
.why-list svg { flex: none; margin-top: 3px; color: var(--color-like); }
.why-list--warn { color: var(--color-muted); font-size: var(--text-xs); }
.why--dark .why-list--warn { color: rgb(255 255 255 / 0.6); }
.why-list--warn svg { color: var(--color-warn); margin-top: 2px; }
.why-none { font-size: var(--text-sm); color: var(--color-muted); }
.bars { display: grid; gap: 6px; margin-top: var(--space-xs); }
.bar-row { display: grid; grid-template-columns: 8.5rem 1fr 2.75rem; align-items: center; gap: var(--space-xs); font-size: var(--text-xs); }
.bar-label { color: var(--color-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bar { height: 6px; border-radius: var(--radius-full); background: rgb(255 255 255 / 0.1); overflow: hidden; }
.bar span { display: block; height: 100%; border-radius: inherit; background: var(--gradient-brand); }
.bar-pts { text-align: right; color: var(--color-muted); font-variant-numeric: tabular-nums; }
.locked { justify-self: start; display: inline-flex; align-items: center; gap: 6px; margin-top: 2px; padding: 4px 10px; border: 0; border-radius: var(--radius-full); background: color-mix(in srgb, var(--color-brand) 24%, transparent); color: #ddd6fe; font-size: var(--text-xs); font-weight: 600; cursor: pointer; }
</style>
