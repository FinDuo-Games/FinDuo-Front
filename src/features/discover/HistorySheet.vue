<script setup lang="ts">
import { Gamepad2, Lock, RotateCcw, X } from 'lucide-vue-next'
import Sheet from '@/shared/components/Sheet.vue'
import Avatar from '@/shared/components/Avatar.vue'
import { gameLabel } from '@/domain/games'
import { useFinduo } from '@/stores/finduo'
import { useChat } from '@/stores/chat'

/** Histórico do deck (Plus): quem passou por você e o que você decidiu; dá pra rever um card. */
defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; revisit: [cardId: string]; upgrade: [] }>()
const store = useFinduo()
const chat = useChat()
const matched = (id: string) => chat.matches.some((m) => m.peerId === id)
</script>

<template>
  <Sheet :open="open" title="Histórico de cards" :subtitle="`${store.seen.length} decisões`" @close="emit('close')">
    <p v-if="!store.isPlus" class="notice"><Lock :size="15" aria-hidden="true" /> Rever um card específico é do Plus. No grátis você vê a lista.</p>
    <p v-if="!store.seen.length" class="muted small">Você ainda não curtiu nem passou ninguém.</p>
    <ul v-else class="item-list">
      <li v-for="s in store.seen" :key="s.card.id" class="item">
        <Avatar :name="s.card.name" :photo="s.card.members[0]?.photo" :size="44" />
        <span class="item-main">
          <span class="item-title">{{ s.card.name }}</span>
          <span class="item-meta">{{ gameLabel(s.card.game) }} · {{ s.card.rank }}</span>
        </span>
        <span class="decision" :class="`decision--${s.decision}`">
          <component :is="s.decision === 'like' ? Gamepad2 : X" :size="14" aria-hidden="true" />
          {{ matched(s.card.id) ? 'Match' : s.decision === 'like' ? 'Curtiu' : 'Passou' }}
        </span>
        <button
          v-if="!matched(s.card.id)" class="icon-btn" :aria-label="`Rever ${s.card.name}`"
          @click="store.isPlus ? emit('revisit', s.card.id) : emit('upgrade')"
        >
          <component :is="store.isPlus ? RotateCcw : Lock" :size="18" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </Sheet>
</template>

<style scoped>
.decision { display: inline-flex; align-items: center; gap: 4px; font-size: var(--text-xs); font-weight: 700; }
.decision--like { color: var(--color-brand-2); }
.decision--pass { color: var(--color-pass); }
</style>
