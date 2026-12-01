/** Grupo (lobby) atual. */
import { defineStore } from 'pinia'
import { computed } from 'vue'
import { db } from '@/services/local/db'
import { groupsService } from '@/services/groups.service'
import { cardById } from '@/services/users.service'

export const useGroup = defineStore('group', () => {
  const group = computed(() => db.group)
  const seatsTaken = computed(() => groupsService.seatsTaken())
  const free = computed(() => (db.group ? db.group.size - seatsTaken.value : 0))
  const requests = computed(() => groupsService.requests())
  const memberIds = computed(() => groupsService.memberIds())
  const invitedCards = computed(() => db.group?.invited.map((id) => cardById(id)).filter((c) => !!c) ?? [])
  return {
    ...groupsService,
    group, seatsTaken, free, requests, memberIds, invitedCards,
    isLeader: computed(() => groupsService.isLeader()),
    canManage: computed(() => groupsService.canManage()),
    fits: (cardId: string) => !!db.group && seatsTaken.value + groupsService.seatsOf(cardId) <= db.group.size,
  }
})
