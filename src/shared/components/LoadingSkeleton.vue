<script setup lang="ts">
/**
 * Esqueleto de carregamento no formato do conteúdo que vai aparecer, pra tela não pular quando os dados chegam.
 * list: linhas com avatar · card: cartões com capa · detail: cabeçalho + blocos · profile: foto grande + linhas · chat: balões.
 */
withDefaults(defineProps<{ rows?: number; variant?: 'list' | 'card' | 'detail' | 'profile' | 'chat' }>(), { rows: 3, variant: 'list' })
</script>

<template>
  <div class="sk" :class="`sk--${variant}`" role="status" aria-busy="true">
    <span class="visually-hidden">Carregando…</span>

    <template v-if="variant === 'list'">
      <div v-for="i in rows" :key="i" class="sk-row">
        <span class="skeleton sk-avatar" />
        <span class="sk-lines"><span class="skeleton sk-line" /><span class="skeleton sk-line sk-line--short" /></span>
      </div>
    </template>

    <template v-else-if="variant === 'card'">
      <div v-for="i in rows" :key="i" class="sk-card">
        <span class="skeleton sk-cover" />
        <span class="skeleton sk-line" />
        <span class="skeleton sk-line sk-line--short" />
      </div>
    </template>

    <template v-else-if="variant === 'detail'">
      <div class="sk-card">
        <span class="skeleton sk-chip" />
        <span class="skeleton sk-title" />
        <span class="skeleton sk-line" />
        <span class="skeleton sk-line sk-line--short" />
      </div>
      <span class="skeleton sk-button" />
      <div v-for="i in rows" :key="i" class="sk-row">
        <span class="skeleton sk-avatar sk-avatar--sm" />
        <span class="sk-lines"><span class="skeleton sk-line sk-line--short" /></span>
      </div>
    </template>

    <template v-else-if="variant === 'profile'">
      <span class="skeleton sk-hero" />
      <div class="sk-pair"><span class="skeleton sk-button" /><span class="skeleton sk-button" /></div>
      <span class="skeleton sk-line" />
      <span class="skeleton sk-line sk-line--short" />
      <div v-for="i in rows" :key="i" class="sk-row">
        <span class="skeleton sk-avatar sk-avatar--sm" />
        <span class="sk-lines"><span class="skeleton sk-line" /></span>
      </div>
    </template>

    <template v-else>
      <span v-for="i in rows" :key="i" class="skeleton sk-bubble" :class="{ 'sk-bubble--me': i % 2 === 0 }" :style="{ width: `${45 + ((i * 17) % 30)}%` }" />
    </template>
  </div>
</template>

<style scoped>
.sk { display: grid; gap: var(--space-md); }
.sk-row { display: flex; align-items: center; gap: var(--space-sm); }
.sk-card { display: grid; gap: var(--space-xs); padding: var(--space-md); border-radius: var(--radius-lg); background: var(--color-surface); }
.sk-avatar { width: 48px; height: 48px; border-radius: 50%; flex: none; }
.sk-avatar--sm { width: 36px; height: 36px; }
.sk-lines { flex: 1; display: grid; gap: 8px; }
.sk-line { height: 12px; border-radius: 6px; width: 70%; }
.sk-line--short { width: 40%; }
.sk-cover { height: 5rem; border-radius: var(--radius-md); }
.sk-chip { width: 5rem; height: 20px; border-radius: var(--radius-full); }
.sk-title { height: 24px; width: 80%; border-radius: 8px; }
.sk-button { height: 44px; border-radius: var(--radius-btn); }
.sk-pair { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-xs); }
.sk-hero { aspect-ratio: 4 / 5; max-height: 52vh; width: 100%; border-radius: var(--radius-lg); }
.sk--chat { padding: var(--space-md); gap: var(--space-xs); }
.sk-bubble { height: 40px; border-radius: 18px; }
.sk-bubble--me { justify-self: end; }
</style>
