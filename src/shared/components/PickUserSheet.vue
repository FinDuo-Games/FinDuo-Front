<script setup lang="ts">
import { computed, ref } from 'vue'
import { Search } from 'lucide-vue-next'
import Sheet from '@/shared/components/Sheet.vue'
import Avatar from '@/shared/components/Avatar.vue'
import StatusIndicator from '@/shared/components/StatusIndicator.vue'
import type { UserId } from '@/domain/types'
import { nameOf, photoOf, presenceOf, userOf } from '@/services/users.service'

/** Escolher jogadores pra convidar. `disabled` devolve o motivo de alguém não poder ser escolhido. */
const props = defineProps<{ open: boolean; title: string; users: UserId[]; action?: string; disabled?: (id: UserId) => string | null; empty?: string }>()
const emit = defineEmits<{ close: []; pick: [id: UserId] }>()
const q = ref('')
const list = computed(() => props.users.filter((id) => nameOf(id).toLowerCase().includes(q.value.trim().toLowerCase())))
const meta = (id: UserId) => {
  const g = userOf(id)?.games[0]
  return g ? `${g.rank} · ${g.role}` : ''
}
</script>

<template>
  <Sheet :open="open" :title="title" @close="emit('close')">
    <div v-if="users.length > 5" class="search">
      <Search :size="16" class="search-icon" aria-hidden="true" />
      <input v-model="q" class="input search-input" placeholder="Buscar pelo nick" aria-label="Buscar jogador" />
    </div>
    <p v-if="!list.length" class="muted small">{{ empty ?? 'Ninguém pra mostrar.' }}</p>
    <ul v-else class="item-list">
      <li v-for="id in list" :key="id" class="item">
        <Avatar :name="nameOf(id)" :photo="photoOf(id)" :size="44" />
        <span class="item-main">
          <span class="item-title">{{ nameOf(id) }} <StatusIndicator :status="presenceOf(id)" /></span>
          <span class="item-meta">{{ disabled?.(id) ?? meta(id) }}</span>
        </span>
        <button class="btn btn--sm" :disabled="!!disabled?.(id)" @click="emit('pick', id)">{{ action ?? 'Convidar' }}</button>
      </li>
    </ul>
  </Sheet>
</template>

<style scoped>
.search { position: relative; }
.search-icon { position: absolute; left: 0.9rem; top: 50%; translate: 0 -50%; color: var(--color-muted); pointer-events: none; }
.search-input { padding-left: 2.5rem; }
</style>
