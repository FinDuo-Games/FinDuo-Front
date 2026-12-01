<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ExternalLink, RefreshCw } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import { INTEGRATIONS, STEAM_DEMO_LIBRARY } from '@/services/integrations.service'
import { STEAM_RETURN, steamService } from '@/services/steam.service'
import { GAMES } from '@/domain/games'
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

/* ---------- Steam: login oficial quando o servidor estiver configurado ---------- */
const route = useRoute()
const router = useRouter()
const steamOn = ref<boolean | null>(null)
const steamBusy = ref(false)
const steam = computed(() => integrations.state('steam'))
/** jogos da Steam que também existem no FinDuo (pelo nome) */
const inFinduo = (name: string) => [...GAMES.map((g) => g.name), 'Rainbow Six', 'Call of Duty'].some((n) => name.toLowerCase().includes(n.toLowerCase()))

async function refreshSteam(okText = 'Jogos da Steam atualizados.') {
  steamBusy.value = true
  feedback(await steamService.sync(), okText)
  steamBusy.value = false
}

async function steamLogout() {
  const yes = await confirmAction({ title: 'Desconectar a Steam?', body: 'Seus jogos da Steam somem do perfil. Dá pra entrar de novo quando quiser.', confirm: 'Desconectar', danger: true })
  if (!yes) return
  await steamService.logout()
  toast('Steam desconectada.')
}

onMounted(async () => {
  const back = route.query.steam
  if (typeof back === 'string') void router.replace({ query: {} })
  steamOn.value = await steamService.available()
  if (back === 'ok') await refreshSteam('Steam conectada.')
  else if (typeof back === 'string' && STEAM_RETURN[back]) toast(STEAM_RETURN[back].text, STEAM_RETURN[back].error ? 'erro' : 'ok')
})

async function copyInvite() {
  const done = await copyText(integrations.discordInvite())
  if (done) toast('Link de demonstração copiado. Ele não leva a um servidor real.')
  else toast('Não deu pra copiar. Tente de novo.', 'erro')
}
</script>

<template>
  <AppHeader title="Integrações" back="/perfil" />
  <main class="page">
    <p class="notice notice--warn">
      <template v-if="steamOn">Discord e Riot: integração futura, modo demonstração. A Steam já entra de verdade, pelo site da própria Steam.</template>
      <template v-else>Integração futura · modo demonstração. Nada aqui se conecta de verdade com Discord, Steam ou Riot: você só guarda seu ID neste aparelho.</template>
    </p>

    <section v-for="id in IDS" :key="id" class="panel stack" :aria-labelledby="`int-${id}`">
      <div class="section-head">
        <h2 :id="`int-${id}`" class="section-title">{{ INTEGRATIONS[id].name }}</h2>
        <span class="tag">
          <template v-if="integrations.state(id).verified">Conectado</template>
          <template v-else-if="integrations.state(id).linked">Vinculado · demonstração<template v-if="integrations.state(id).at"> · {{ timeAgo(integrations.state(id).at!) }}</template></template>
          <template v-else>Não vinculado</template>
        </span>
      </div>

      <!-- Steam conectada de verdade -->
      <template v-if="id === 'steam' && steam.verified && steam.steam">
        <div class="item">
          <img v-if="steam.steam.avatar" :src="steam.steam.avatar" alt="" class="steam-ava" width="48" height="48" />
          <div class="item-main">
            <p class="item-title">{{ steam.steam.name }}</p>
            <p class="item-meta">Steam ID {{ steam.steam.steamId }} · atualizado {{ timeAgo(steam.steam.fetchedAt) }}</p>
          </div>
          <a class="icon-btn" :href="steam.steam.profileUrl" target="_blank" rel="noopener" aria-label="Abrir perfil na Steam"><ExternalLink :size="18" aria-hidden="true" /></a>
        </div>

        <div class="stack">
          <div class="section-head">
            <h3 class="strong small">Jogos na Steam</h3>
            <button class="btn btn--ghost btn--sm" :disabled="steamBusy" @click="refreshSteam()"><RefreshCw :size="15" aria-hidden="true" :class="{ spin: steamBusy }" /> Atualizar</button>
          </div>
          <p v-if="steam.steam.gamesPrivate" class="notice">Sua lista de jogos está privada na Steam. Em Steam → Perfil → Privacidade, deixe "Detalhes do jogo" como Público e toque em Atualizar.</p>
          <p v-else-if="!steam.steam.games.length" class="muted small">Nenhum jogo nessa conta.</p>
          <ul v-else class="item-list">
            <li v-for="g in steam.steam.games.slice(0, 20)" :key="g.appid" class="item">
              <img v-if="g.icon" :src="g.icon" alt="" class="steam-icon" width="32" height="32" loading="lazy" />
              <div class="item-main">
                <p class="item-title">{{ g.name }}</p>
                <p v-if="inFinduo(g.name)" class="item-meta">Tem no FinDuo</p>
              </div>
              <span class="small strong tabular">{{ g.hours.toLocaleString('pt-BR') }} h</span>
            </li>
          </ul>
        </div>
        <button class="btn btn--ghost btn--sm" @click="steamLogout">Desconectar a Steam</button>
      </template>

      <!-- Steam disponível, ainda não conectada -->
      <template v-else-if="id === 'steam' && steamOn">
        <a class="btn btn--block" :href="steamService.loginUrl()">Entrar com a Steam</a>
        <p class="hint">Você digita a senha no site da Steam. O FinDuo recebe só seu Steam ID, nick, avatar e a lista de jogos com as horas.</p>
      </template>

      <form v-else-if="!integrations.state(id).linked" class="form" @submit.prevent="doLink(id)">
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

<style scoped>
.steam-ava { width: 48px; height: 48px; border-radius: var(--radius-md); flex: none; }
.steam-icon { width: 32px; height: 32px; border-radius: 6px; flex: none; }
.tabular { font-variant-numeric: tabular-nums; }
.spin { animation: spin 0.8s linear infinite; }
@keyframes spin { to { rotate: 360deg; } }
</style>
