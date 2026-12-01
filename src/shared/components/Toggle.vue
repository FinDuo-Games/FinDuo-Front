<script setup lang="ts">
/** Interruptor liga/desliga com título e descrição. */
defineProps<{ modelValue: boolean; label: string; description?: string; disabled?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [v: boolean] }>()
</script>

<template>
  <div class="toggle-row">
    <span class="toggle-text">
      <span class="toggle-title">{{ label }}</span>
      <span v-if="description" class="toggle-sub">{{ description }}</span>
    </span>
    <button
      type="button" role="switch" class="switch" :aria-checked="modelValue" :aria-label="label" :disabled="disabled"
      @click="emit('update:modelValue', !modelValue)"
    ><span /></button>
  </div>
</template>

<style scoped>
.toggle-row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-md); }
.toggle-text { display: grid; gap: 2px; min-width: 0; }
.toggle-title { font-weight: 500; }
.toggle-sub { color: var(--color-muted); font-size: var(--text-xs); }
.switch { flex: none; width: 3.25rem; height: 2rem; padding: 3px; border: 0; border-radius: var(--radius-btn); background: var(--color-surface-3); cursor: pointer; transition: background var(--dur-micro); }
.switch span { display: block; width: calc(2rem - 6px); height: calc(2rem - 6px); border-radius: calc(var(--radius-btn) - 3px); background: #fff; transition: transform var(--dur-short) var(--ease-spring); }
.switch[aria-checked="true"] { background: var(--gradient-brand); }
.switch[aria-checked="true"] span { transform: translateX(1.25rem); }
.switch:disabled { opacity: 0.4; cursor: not-allowed; }
</style>
