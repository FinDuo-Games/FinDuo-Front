<script setup lang="ts">
import { computed } from 'vue'
import { CalendarPlus, Users } from 'lucide-vue-next'
import Sheet from '@/shared/components/Sheet.vue'
import { SIZE_LABEL } from '@/domain/games'
import { dayLabel } from '@/domain/time'
import { effectiveStatus, freeSeats, isActive } from '@/domain/parties'
import { ME, type UserId } from '@/domain/types'
import { db } from '@/services/local/db'
import { groupsService } from '@/services/groups.service'
import { partiesService } from '@/services/parties.service'
import { nameOf } from '@/services/users.service'
import { CARD_OF_USER } from '@/mocks/users'
import { feedback } from '@/shared/composables/feedback'

/** Convidar um jogador pro seu grupo ou pra uma partida que você organiza. */
const props = defineProps<{ open: boolean; userId: UserId }>()
const emit = defineEmits<{ close: [] }>()

const parties = computed(() => db.parties.filter((p) => p.hostId === ME && isActive(effectiveStatus(p))))
const cardId = computed(() => CARD_OF_USER.get(props.userId))

function partyBlocker(id: string) {
  const p = partiesService.get(id)!
  if (p.participants.includes(props.userId)) return 'Já está nessa partida'
  if (p.invites.includes(props.userId)) return 'Convite já enviado'
  if (!freeSeats(p)) return 'Sem vaga'
  return null
}
const groupBlocker = computed(() => {
  const g = db.group
  if (!g) return 'Você não tem grupo aberto'
  if (!groupsService.canManage()) return 'Só líder e moderadores chamam gente'
  if (!cardId.value) return 'Esse jogador não está no deck'
  if (g.invited.includes(cardId.value)) return 'Já está no grupo'
  if (groupsService.seatsTaken() + groupsService.seatsOf(cardId.value) > g.size) return 'Não cabe no grupo'
  return null
})

function toParty(id: string) {
  if (feedback(partiesService.invite(id, props.userId), `Convite enviado pra ${nameOf(props.userId)}. A resposta chega em instantes (simulação).`)) emit('close')
}
function toGroup() {
  if (cardId.value && feedback(groupsService.invite(cardId.value), `${nameOf(props.userId)} entrou no seu grupo.`)) emit('close')
}
</script>

<template>
  <Sheet :open="open" :title="`Convidar ${nameOf(userId)}`" @close="emit('close')">
    <ul class="item-list">
      <li class="item">
        <span class="ico"><Users :size="18" aria-hidden="true" /></span>
        <span class="item-main">
          <span class="item-title">{{ db.group ? db.group.name : 'Meu grupo' }}</span>
          <span class="item-meta">{{ groupBlocker ?? (db.group ? `${SIZE_LABEL[db.group.size]} · ${groupsService.seatsTaken()}/${db.group.size}` : '') }}</span>
        </span>
        <button v-if="db.group" class="btn btn--sm" :disabled="!!groupBlocker" @click="toGroup">Chamar</button>
        <RouterLink v-else to="/grupo" class="btn btn--ghost btn--sm" @click="emit('close')">Abrir grupo</RouterLink>
      </li>
      <li v-for="p in parties" :key="p.id" class="item">
        <span class="ico"><CalendarPlus :size="18" aria-hidden="true" /></span>
        <span class="item-main">
          <span class="item-title">{{ p.title }}</span>
          <span class="item-meta">{{ partyBlocker(p.id) ?? `${dayLabel(p.date)}, ${p.time} · ${p.participants.length}/${p.size}` }}</span>
        </span>
        <button class="btn btn--sm" :disabled="!!partyBlocker(p.id)" @click="toParty(p.id)">Convidar</button>
      </li>
    </ul>
    <p v-if="!parties.length" class="muted small">Você não organiza nenhuma partida aberta. <RouterLink to="/partidas/nova" class="link-btn" @click="emit('close')">Criar partida</RouterLink></p>
  </Sheet>
</template>

<style scoped>
.ico { flex: none; width: 2.5rem; height: 2.5rem; display: grid; place-items: center; border-radius: var(--radius-md); background: var(--color-surface-2); color: var(--color-brand-2); }
</style>
