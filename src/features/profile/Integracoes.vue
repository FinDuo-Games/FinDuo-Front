<script setup lang="ts">
import { reactive } from 'vue'
import AppHeader from '@/shared/components/AppHeader.vue'
import { INTEGRATIONS, STEAM_DEMO_LIBRARY } from '@/services/integrations.service'
import { useIntegrations } from '@/stores/safety'
import { useFinduo } from '@/stores/finduo'
import { gameLabel } from '@/domain/games'
import { timeAgo } from '@/domain/time'
import type { IntegrationId } from '@/domain/types'
import { confirmAction, copyText, feedback, toast } from '@/shared/composables/feedback'

const integrations = useIntegrations()
const app = useFinduo()

const IDS: IntegrationId[] = ['discord', 'steam', 'riot']
const values = reactive<Record<IntegrationId, string>>({ discord: '', steam: '', riot: '' })

const riotGames = () => app.profile.games.filter((g) => g.game === 'valorant' || g.game === 'lol')

function doLink(id: IntegrationId) {
  if (feedback(integrations.link(id, values[id]), 'Vinculado em modo demonstração.')) values[id] = ''
}

async function doUnlink(id: IntegrationId) {
  const name = INTEGRATIONS[id].name
  const yes = await confirmAction({ title: `Desvincular ${name}?`, body: 'Seu ID some do perfil neste aparelho. Você pode vincular de novo quando quiser.', confirm: 'Desvincular', danger: true })
  if (!yes) return
  integrations.unlink(id)
  toast(`${name} desvinculado.`)
}

async function copyInvite() {
  const done = await copyText(integrations.discordInvite())
  if (done) toast('Link de demonstração copiado. Ele não leva a um servidor real.')
  else toast('Não deu pra copiar. Tente de novo.', 'erro')
}
</script>

<template>
  <AppHeader title="Integrações" back="/perfil" />
  <main class="page">
    <p class="notice notice--warn">Integração futura · modo demonstração. Nada aqui se conecta de verdade com Discord, Steam ou Riot: você só guarda seu ID neste aparelho.</p>

    <section v-for="id in IDS" :key="id" class="panel stack" :aria-labelledby="`int-${id}`">
      <div class="section-head">
        <h2 :id="`int-${id}`" class="section-title">{{ INTEGRATIONS[id].name }}</h2>
        <span class="tag">
          <template v-if="integrations.state(id).linked">Vinculado · demonstração<template v-if="integrations.state(id).at"> · {{ timeAgo(integrations.state(id).at!) }}</template></template>
          <template v-else>Não vinculado</template>
        </span>
      </div>

      <form v-if="!integrations.state(id).linked" class="form" @submit.prevent="doLink(id)">
        <label class="field">
          <span>{{ INTEGRATIONS[id].field }}</span>
          <input v-model="values[id]" class="input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" :placeholder="INTEGRATIONS[id].placeholder" />
          <small class="hint">{{ INTEGRATIONS[id].hint }}</small>
        </label>
        <button type="submit" class="btn btn--block" :disabled="!values[id].trim()">Vincular</button>
      </form>

      <template v-else>
        <div class="item">
          <div class="item-main">
            <p class="item-title">{{ integrations.state(id).handle }}</p>
            <p class="item-meta">{{ INTEGRATIONS[id].field }}</p>
          </div>
          <div class="item-actions">
            <button class="btn btn--ghost btn--sm" @click="doUnlink(id)">Desvincular</button>
          </div>
        </div>

        <div v-if="id === 'steam'" class="stack">
          <h3 class="strong small">Biblioteca de demonstração</h3>
          <ul class="item-list">
            <li v-for="g in STEAM_DEMO_LIBRARY" :key="g.name" class="item">
              <div class="item-main"><p class="item-title">{{ g.name }}</p></div>
              <span class="muted small">— h</span>
            </li>
          </ul>
          <p class="muted xsmall">Dados fictícios: a biblioteca real chega com a integração oficial.</p>
        </div>

        <div v-if="id === 'riot'" class="stack">
          <h3 class="strong small">Perfil demonstrativo</h3>
          <p class="small">Riot ID: <span class="strong">{{ integrations.state(id).handle }}</span></p>
          <ul v-if="riotGames().length" class="item-list">
            <li v-for="g in riotGames()" :key="g.game" class="item">
              <div class="item-main">
                <p class="item-title">{{ gameLabel(g.game) }}</p>
                <p class="item-meta">Elo informado por você: {{ g.rank }}</p>
              </div>
            </li>
          </ul>
          <p v-else class="muted small">Você ainda não adicionou Valorant nem LoL ao perfil.</p>
          <p class="muted xsmall">Estatísticas oficiais da Riot: integração futura.</p>
        </div>
      </template>

      <div v-if="id === 'discord'">
        <button class="btn btn--ghost btn--sm" @click="copyInvite">Copiar convite (demo)</button>
      </div>
    </section>
  </main>
</template>
