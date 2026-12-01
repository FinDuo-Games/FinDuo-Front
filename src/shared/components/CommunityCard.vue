<script setup lang="ts">
import { Lock, Users } from 'lucide-vue-next'
import MediaImg from '@/shared/components/MediaImg.vue'
import { gameLabel } from '@/domain/games'
import type { Community } from '@/domain/types'

/** Cartão de comunidade: capa, avatar, nome, membros, categorias. */
defineProps<{ community: Community; status?: string }>()
</script>

<template>
  <RouterLink :to="`/comunidades/${community.id}`" class="cc">
    <div class="cc-cover" :class="`cover--${community.cover}`">
      <MediaImg v-if="community.coverMedia" :id="community.coverMedia" />
    </div>
    <div class="cc-body">
      <span class="cc-avatar" aria-hidden="true">
        <MediaImg v-if="community.avatarMedia" :id="community.avatarMedia" />
        <template v-else>{{ community.emoji }}</template>
      </span>
      <div class="cc-main">
        <h3 class="cc-name">{{ community.name }} <Lock v-if="community.visibility === 'privada'" :size="13" aria-label="Privada" /></h3>
        <p class="cc-meta"><Users :size="13" aria-hidden="true" /> {{ community.members.length }} {{ community.members.length === 1 ? 'membro' : 'membros' }}<template v-if="community.game"> · {{ gameLabel(community.game) }}</template></p>
      </div>
      <p class="cc-desc">{{ community.description }}</p>
      <div class="row-wrap cc-tags">
        <span v-for="c in community.categories.slice(0, 3)" :key="c" class="tag cc-tag">{{ c }}</span>
        <span v-if="status" class="cc-status">{{ status }}</span>
      </div>
    </div>
  </RouterLink>
</template>

<style scoped>
.cc { display: grid; border-radius: var(--radius-lg); overflow: hidden; background: var(--color-surface); border: 1px solid var(--color-line); color: var(--color-text); text-decoration: none; transition: border-color var(--dur-micro); }
.cc:hover { border-color: var(--color-line-strong); }
.cc-cover { height: 4.5rem; overflow: hidden; }
.cc-body { display: grid; grid-template-columns: auto 1fr; column-gap: var(--space-sm); row-gap: var(--space-xs); padding: 0 var(--space-md) var(--space-md); }
.cc-avatar { flex: none; width: 3.5rem; height: 3.5rem; margin-top: -1.5rem; display: grid; place-items: center; overflow: hidden; border-radius: var(--radius-md); background: #000; box-shadow: 0 0 0 3px var(--color-surface); font-size: 1.75rem; }
.cc-main { min-width: 0; display: grid; gap: 4px; align-content: start; padding-top: var(--space-xs); }
.cc-desc, .cc-tags { grid-column: 1 / -1; }
.cc-name { display: flex; align-items: center; gap: 6px; font-size: var(--text-md); overflow-wrap: anywhere; }
.cc-meta { display: flex; align-items: center; gap: 5px; color: var(--color-muted); font-size: var(--text-xs); }
.cc-desc { color: var(--color-text-2); font-size: var(--text-sm); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.cc-tag { font-size: var(--text-xs); padding: 1px 8px; }
.cc-status { margin-left: auto; font-size: var(--text-xs); font-weight: 700; color: var(--color-brand-2); }
</style>
