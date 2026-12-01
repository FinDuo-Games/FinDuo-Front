<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue'
import { X } from 'lucide-vue-next'
import { sheet } from '@/shared/lib/motion'

/** Folha que sobe de baixo, com título e fechar. Esc fecha. */
const props = defineProps<{ open: boolean; title: string; subtitle?: string }>()
const emit = defineEmits<{ close: [] }>()

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}
watch(() => props.open, (o) => (o ? window.addEventListener('keydown', onKey) : window.removeEventListener('keydown', onKey)), { immediate: true })
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <Transition :css="false" @enter="sheet.enter" @leave="sheet.leave">
      <div v-if="open" class="scrim" @click.self="emit('close')">
        <div class="sheet" role="dialog" aria-modal="true" :aria-label="title">
          <span class="sheet-grip" aria-hidden="true" />
          <div class="sheet-head">
            <div class="sheet-titles">
              <h2>{{ title }}</h2>
              <p v-if="subtitle" class="muted small">{{ subtitle }}</p>
            </div>
            <button class="icon-btn" aria-label="Fechar" @click="emit('close')"><X :size="22" aria-hidden="true" /></button>
          </div>
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.sheet-head { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-sm); }
.sheet-titles { display: grid; gap: 2px; min-width: 0; }
.sheet-head h2 { font-size: var(--text-lg); }
</style>
