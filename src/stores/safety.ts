/** Privacidade, moderação, reputação e integrações. */
import { defineStore } from 'pinia'
import { computed } from 'vue'
import { db } from '@/services/local/db'
import { privacyService } from '@/services/privacy.service'
import { reputationService } from '@/services/reputation.service'
import { integrationsService } from '@/services/integrations.service'

export const useSafety = defineStore('safety', () => ({
  ...privacyService,
  privacy: computed(() => db.privacy),
  blocked: computed(() => db.blocked),
  reports: computed(() => db.reports),
}))

export const useReputation = defineStore('reputation', () => ({
  ...reputationService,
  all: computed(() => db.reviews),
}))

export const useIntegrations = defineStore('integrations', () => ({
  ...integrationsService,
  states: computed(() => db.integrations),
}))
