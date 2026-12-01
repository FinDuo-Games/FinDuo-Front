/** Comunidades, times e feed. */
import { defineStore } from 'pinia'
import { computed } from 'vue'
import { ME } from '@/domain/types'
import { db } from '@/services/local/db'
import { communitiesService } from '@/services/communities.service'
import { teamsService } from '@/services/teams.service'
import { feedService } from '@/services/feed.service'

export const useCommunities = defineStore('communities', () => {
  const visible = computed(() => db.communities.filter((c) => !db.blocked.includes(c.ownerId)))
  return {
    ...communitiesService,
    all: visible,
    joined: computed(() => visible.value.filter((c) => c.members.includes(ME))),
    invites: computed(() => visible.value.filter((c) => c.invites.includes(ME))),
    owned: computed(() => db.communities.filter((c) => c.ownerId === ME)),
  }
})

export const useTeams = defineStore('teams', () => {
  const visible = computed(() => db.teams.filter((t) => !db.blocked.includes(t.captainId)))
  const mine = computed(() => visible.value.filter((t) => teamsService.isMember(t, ME)))
  return {
    ...teamsService,
    all: visible,
    mine,
    captainOf: computed(() => db.teams.filter((t) => t.captainId === ME)),
    /** Vagas abertas em times de que você não faz parte. */
    openVacancies: computed(() =>
      visible.value
        .filter((t) => !teamsService.isMember(t, ME))
        .flatMap((t) => t.vacancies.filter((v) => v.open).map((v) => ({ team: t, vacancy: v })))
        .sort((a, b) => Number(!!b.vacancy.featured) - Number(!!a.vacancy.featured) || b.vacancy.createdAt - a.vacancy.createdAt),
    ),
    pendingFor: (teamId: string) => db.applications.filter((a) => a.teamId === teamId && a.status === 'pendente'),
    myApplicationTo: (teamId: string) => db.applications.find((a) => a.teamId === teamId && a.userId === ME && a.status === 'pendente'),
  }
})

export const useFeed = defineStore('feed', () => ({
  ...feedService,
  count: computed(() => db.posts.length),
}))
