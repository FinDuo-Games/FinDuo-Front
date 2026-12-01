<script setup lang="ts">
import { UserX } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import AppHeader from '@/shared/components/AppHeader.vue'
import Avatar from '@/shared/components/Avatar.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import Toggle from '@/shared/components/Toggle.vue'
import { useSafety } from '@/stores/safety'
import { authService } from '@/services/auth.service'
import { hasApi } from '@/services/http'
import { nameOf, photoOf } from '@/services/users.service'
import { AUDIENCE_LABEL } from '@/domain/privacy'
import { timeAgo } from '@/domain/time'
import type { Audience, PrivacySettings, ReportTarget } from '@/domain/types'
import { confirmAction, toast } from '@/shared/composables/feedback'

const safety = useSafety()
const router = useRouter()

const AUDIENCES = Object.keys(AUDIENCE_LABEL) as Audience[]
const VISIBILITY: { id: PrivacySettings['profile']; label: string }[] = [
  { id: 'publico', label: 'Público' },
  { id: 'matches', label: 'Só matches' },
  { id: 'privado', label: 'Privado' },
]
const TARGET_LABEL: Record<ReportTarget, string> = {
  perfil: 'Perfil', mensagem: 'Mensagem', publicacao: 'Publicação', comentario: 'Comentário', comunidade: 'Comunidade', avaliacao: 'Avaliação', time: 'Time',
}

function set(patch: Partial<PrivacySettings>) {
  safety.update(patch)
  toast('Preferência salva.')
}

function unblock(id: string) {
  safety.unblock(id)
  toast(`${nameOf(id)} desbloqueado.`)
}

function download() {
  const blob = new Blob([safety.exportData()], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'finduo-dados.json'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  toast('Arquivo gerado.')
}

async function restore() {
  const yes = await confirmAction({ title: 'Restaurar dados de demonstração?', body: 'Recria partidas, comunidades, times, feed e avaliações de demonstração. Seu perfil, matches e conversas continuam.', confirm: 'Restaurar' })
  if (!yes) return
  safety.restoreDemo()
  toast('Dados de demonstração restaurados.')
}

async function wipe() {
  const yes = await confirmAction({ title: 'Apagar tudo deste aparelho?', body: 'Perfil, matches, conversas e tudo que o app guardou aqui somem. Não dá pra desfazer.', confirm: 'Apagar tudo', danger: true })
  if (!yes) return
  await safety.wipe()
  router.replace('/entrar')
}

async function deleteAccount() {
  const yes = await confirmAction(hasApi
    ? { title: 'Excluir sua conta?', body: 'Isso apaga a conta no servidor (perfil, matches, mensagens) e tudo que está neste aparelho. Não dá pra recuperar.', confirm: 'Excluir conta', danger: true }
    : { title: 'Excluir conta de demonstração?', body: 'Isso apaga a conta e tudo que está neste aparelho. Não existe cópia em servidor, então não há como recuperar.', confirm: 'Excluir conta', danger: true })
  if (!yes) return
  await authService.deleteAccount()
  router.replace('/entrar')
}
</script>

<template>
  <AppHeader title="Privacidade e segurança" back="/perfil" />
  <main class="page">
    <section class="section" aria-labelledby="pv-who">
      <div class="section-head"><h2 id="pv-who" class="section-title">Quem pode chegar até você</h2></div>
      <div class="panel stack">
        <fieldset class="stack">
          <legend class="strong small">Quem pode te convidar</legend>
          <div class="seg">
            <button v-for="a in AUDIENCES" :key="a" type="button" :aria-pressed="safety.privacy.invites === a" @click="set({ invites: a })">{{ AUDIENCE_LABEL[a] }}</button>
          </div>
        </fieldset>
        <fieldset class="stack">
          <legend class="strong small">Quem pode te mandar mensagem</legend>
          <div class="seg">
            <button v-for="a in AUDIENCES" :key="a" type="button" :aria-pressed="safety.privacy.messages === a" @click="set({ messages: a })">{{ AUDIENCE_LABEL[a] }}</button>
          </div>
        </fieldset>
        <fieldset class="stack">
          <legend class="strong small">Quem vê seu perfil</legend>
          <div class="seg">
            <button v-for="v in VISIBILITY" :key="v.id" type="button" :aria-pressed="safety.privacy.profile === v.id" @click="set({ profile: v.id })">{{ v.label }}</button>
          </div>
        </fieldset>
        <Toggle :model-value="safety.privacy.showPresence" label="Mostrar meu status" @update:model-value="set({ showPresence: $event })" />
        <Toggle
          :model-value="safety.privacy.simulations" label="Respostas simuladas"
          description="Jogadores de demonstração respondem mensagens, aprovam pedidos e reagem a posts. Desligar cancela o que estava agendado."
          @update:model-value="set({ simulations: $event })"
        />
      </div>
    </section>

    <section class="section" aria-labelledby="pv-blocked">
      <div class="section-head"><h2 id="pv-blocked" class="section-title">Bloqueados</h2></div>
      <ul v-if="safety.blocked.length" class="item-list">
        <li v-for="id in safety.blocked" :key="id" class="item">
          <Avatar :name="nameOf(id)" :photo="photoOf(id)" :size="40" />
          <div class="item-main"><p class="item-title">{{ nameOf(id) }}</p></div>
          <div class="item-actions"><button class="btn btn--ghost btn--sm" @click="unblock(id)">Desbloquear</button></div>
        </li>
      </ul>
      <EmptyState v-else compact :icon="UserX" title="Ninguém bloqueado" text="Quem você bloquear aparece aqui." />
    </section>

    <section class="section" aria-labelledby="pv-reports">
      <div class="section-head"><h2 id="pv-reports" class="section-title">Denúncias enviadas</h2></div>
      <ul v-if="safety.reports.length" class="item-list">
        <li v-for="r in safety.reports" :key="r.id" class="item">
          <div class="item-main">
            <p class="item-title">{{ TARGET_LABEL[r.target] }} · {{ r.reason }}</p>
            <p class="item-meta">{{ timeAgo(r.at) }} · Enviada · {{ hasApi ? 'em análise pela moderação' : 'análise futura' }}</p>
          </div>
        </li>
      </ul>
      <p v-else class="muted small">Você ainda não denunciou nada.</p>
    </section>

    <section class="section" aria-labelledby="pv-data">
      <div class="section-head"><h2 id="pv-data" class="section-title">Seus dados neste aparelho</h2></div>
      <div class="panel stack">
        <button class="btn btn--ghost btn--block" @click="download">Baixar meus dados (JSON)</button>
        <button class="btn btn--ghost btn--block" @click="restore">Restaurar dados de demonstração</button>
        <button class="btn btn--danger btn--block" @click="wipe">Apagar tudo deste aparelho</button>
        <button class="btn btn--danger btn--block" @click="deleteAccount">{{ hasApi ? 'Excluir minha conta' : 'Excluir conta de demonstração' }}</button>
      </div>
    </section>

    <p v-if="hasApi" class="notice">Bloqueios e denúncias vão pro servidor. Quem você bloqueia some do seu deck e o match entre vocês acaba.</p>
    <p v-else class="notice">Essas regras valem neste aparelho. A proteção de verdade (bloquear no servidor, moderar denúncias) depende do back, que chega numa próxima etapa.</p>
  </main>
</template>

<style scoped>
fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
</style>
