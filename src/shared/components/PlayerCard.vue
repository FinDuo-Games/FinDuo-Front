<script setup lang="ts">
import { computed } from 'vue'
import { Star } from 'lucide-vue-next'
import Avatar from '@/shared/components/Avatar.vue'
import StatusIndicator from '@/shared/components/StatusIndicator.vue'
import CompatibilityBadge from '@/shared/components/CompatibilityBadge.vue'
import EloBadge from '@/shared/components/EloBadge.vue'
import { gameLabel } from '@/domain/games'
import type { DemoUser } from '@/domain/types'

/** Linha de jogador: foto com status, nick, jogo e elo, compatibilidade e ações (slot). */
const props = defineProps<{ user: DemoUser; score?: number; game?: string; favorite?: boolean; reason?: string }>()
const g = computed(() => props.user.games.find((x) => x.game === (props.game ?? props.user.lookingFor)) ?? props.user.games[0])
</script>

<template>
  <div class="player">
    <RouterLink :to="`/jogador/${user.id}`" class="player-link" :aria-label="`Ver perfil de ${user.tag}`">
      <span class="ava">
        <Avatar :name="user.tag" :photo="user.photo" :size="52" />
        <StatusIndicator :status="user.presence" class="ava-status" :size="12" />
      </span>
      <span class="item-main">
        <span class="item-title">
          {{ user.tag }}
          <Star v-if="favorite" :size="14" class="fav" aria-label="Favorito" />
        </span>
        <span class="item-meta">{{ g ? `${gameLabel(g.game)} · ${g.role}` : 'Sem jogo' }} · {{ user.platform }}</span>
        <span class="tags-row">
          <EloBadge v-if="g" :rank="g.rank" :game="g.game" />
          <CompatibilityBadge v-if="score !== undefined" :score="score" compact />
          <span v-if="reason" class="reason">{{ reason }}</span>
        </span>
      </span>
    </RouterLink>
    <div v-if="$slots.default" class="item-actions"><slot /></div>
  </div>
</template>

<style scoped>
.player { display: flex; align-items: center; gap: var(--space-sm); padding: var(--space-sm) 0; min-width: 0; }
.player-link { flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--space-sm); color: inherit; text-decoration: none; border-radius: var(--radius-md); }
.ava { position: relative; flex: none; }
.ava-status { position: absolute; right: 1px; bottom: 1px; }
.fav { color: var(--color-undo); fill: var(--color-undo); }
.tags-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 3px; }
.reason { font-size: var(--text-xs); color: var(--color-text-2); }
</style>
