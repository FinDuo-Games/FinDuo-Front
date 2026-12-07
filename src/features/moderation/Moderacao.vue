<script setup lang="ts">
import { ShieldCheck } from 'lucide-vue-next'
import { onMounted, ref, watch } from 'vue'
import AppHeader from '@/shared/components/AppHeader.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import LoadingSkeleton from '@/shared/components/LoadingSkeleton.vue'
import { timeAgo } from '@/domain/time'
import type { ReportTarget } from '@/domain/types'
import { HttpError } from '@/services/http'
import { fetchQueue, moderation, resolveReport, unban, type QueueItem, type QueueStatus, type ReportAction } from '@/services/remote/moderation'
import { confirmAction, toast } from '@/shared/composables/feedback'

const TARGET_LABEL: Record<ReportTarget, string> = {
  perfil: 'Perfil', mensagem: 'Mensagem', publicacao: 'Publicação', comentario: 'Comentário', comunidade: 'Comunidade', avaliacao: 'Avaliação', time: 'Time',
}
const TABS: { id: QueueStatus; label: string }[] = [
  { id: 'OPEN', label: 'Abertas' },
  { id: 'ACTIONED', label: 'Com ação' },
  { id: 'DISMISSED', label: 'Arquivadas' },
]
const ACTION_LABEL: Record<string, string> = { dismiss: 'Arquivada', remove_content: 'Conteúdo removido', ban_user: 'Conta suspensa' }

const tab = ref<QueueStatus>('OPEN')
const items = ref<QueueItem[]>([])
const loading = ref(true)
const error = ref('')
const busy = ref<string | null>(null)

async function load() {
  loading.value = true
  error.value = ''
  try {
    items.value = await fetchQueue(tab.value)
  } catch (e) {
    error.value = e instanceof HttpError && e.status === 403 ? 'Só moderadores veem esta tela.' : 'Não deu pra carregar as denúncias.'
    items.value = []
  } finally {
    loading.value = false
  }
}

async function act(item: QueueItem, action: ReportAction) {
  if (action !== 'dismiss') {
    const who = item.preview.author?.username ?? 'o autor'
    const yes = await confirmAction(action === 'ban_user'
      ? { title: `Suspender ${who}?`, body: 'Remove o conteúdo denunciado e bloqueia o acesso da conta. Dá pra reverter depois.', confirm: 'Suspender', danger: true }
      : { title: 'Remover o conteúdo?', body: 'Some pra todo mundo. Não dá pra desfazer.', confirm: 'Remover', danger: true })
    if (!yes) return
  }
  busy.value = item.id
  try {
    const res = await resolveReport(item.id, action)
    items.value = items.value.filter((x) => x.id !== item.id)
    toast(`${ACTION_LABEL[action]} (${res.resolved} denúncia${res.resolved === 1 ? '' : 's'}).`)
  } catch {
    toast('Não deu pra aplicar a ação. Tente de novo.')
  } finally {
    busy.value = null
  }
}

async function revertBan(item: QueueItem) {
  const author = item.preview.author
  if (!author) return
  busy.value = item.id
  try {
    await unban(author.id)
    author.bannedAt = null
    toast(`${author.username} pode voltar a entrar.`)
  } catch {
    toast('Não deu pra reverter a suspensão.')
  } finally {
    busy.value = null
  }
}

watch(tab, load)
onMounted(load)
</script>

<template>
  <AppHeader title="Moderação" back="/perfil" />
  <main class="page">
    <EmptyState v-if="!moderation.isAdmin" :icon="ShieldCheck" title="Acesso restrito" text="Só moderadores veem esta tela." />
    <template v-else>
      <div class="seg" role="tablist" aria-label="Situação das denúncias">
        <button v-for="t in TABS" :key="t.id" type="button" role="tab" :aria-selected="tab === t.id" :aria-pressed="tab === t.id" @click="tab = t.id">{{ t.label }}</button>
      </div>

      <LoadingSkeleton v-if="loading" :rows="3" />
      <p v-else-if="error" class="notice" role="alert">{{ error }}</p>
      <EmptyState v-else-if="!items.length" compact :icon="ShieldCheck" title="Nada por aqui" :text="tab === 'OPEN' ? 'Nenhuma denúncia esperando análise.' : 'Nenhuma denúncia nesta lista.'" />

      <ul v-else class="queue">
        <li v-for="item in items" :key="item.id" class="panel stack report">
          <div class="report-head">
            <span class="strong">{{ TARGET_LABEL[item.target] ?? item.target }}</span>
            <span class="count" :aria-label="`${item.count} denúncias`">{{ item.count }}×</span>
            <span class="muted small">{{ timeAgo(new Date(item.firstAt).getTime()) }}</span>
          </div>
          <p class="small">
            <span class="muted">Autor:</span>
            {{ item.preview.author?.username ?? 'desconhecido' }}
            <span v-if="item.preview.author?.bannedAt" class="tag">suspenso</span>
          </p>
          <blockquote v-if="item.preview.text" class="quote">{{ item.preview.text }}</blockquote>
          <p v-else class="muted small">Conteúdo não encontrado (já removido ou só existe no aparelho de quem denunciou).</p>
          <p class="small"><span class="muted">Motivos:</span> {{ item.reasons.join(', ') }}</p>
          <ul v-if="item.details.length" class="details small">
            <li v-for="(d, i) in item.details" :key="i">“{{ d }}”</li>
          </ul>
          <p class="muted small">Denunciado por {{ item.reporters.join(', ') }}</p>

          <div v-if="tab === 'OPEN'" class="row-wrap">
            <button class="btn btn--ghost btn--sm" :disabled="busy === item.id" @click="act(item, 'dismiss')">Arquivar</button>
            <button v-if="item.target !== 'perfil'" class="btn btn--danger btn--sm" :disabled="busy === item.id" @click="act(item, 'remove_content')">Remover conteúdo</button>
            <button v-if="item.preview.author" class="btn btn--danger btn--sm" :disabled="busy === item.id" @click="act(item, 'ban_user')">Suspender conta</button>
          </div>
          <div v-else class="row-wrap">
            <span class="muted small">{{ ACTION_LABEL[item.action ?? ''] ?? 'Resolvida' }}</span>
            <button v-if="item.preview.author?.bannedAt" class="btn btn--ghost btn--sm" :disabled="busy === item.id" @click="revertBan(item)">Reverter suspensão</button>
          </div>
        </li>
      </ul>
    </template>
  </main>
</template>

<style scoped>
.queue { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-sm); }
.report-head { display: flex; align-items: baseline; gap: var(--space-xs); }
.report-head .muted { margin-left: auto; }
.count { font-size: var(--text-xs); font-weight: 700; padding: 0 var(--space-xs); border-radius: var(--radius-btn); background: var(--color-surface-2); }
.tag { font-size: var(--text-xs); font-weight: 700; color: var(--color-pass); margin-left: var(--space-2xs); }
.quote { margin: 0; padding: var(--space-xs) var(--space-sm); border-left: 3px solid var(--color-line-strong); background: var(--color-surface-2); border-radius: var(--radius-md); overflow-wrap: anywhere; white-space: pre-wrap; }
.details { margin: 0; padding-left: var(--space-md); display: grid; gap: var(--space-2xs); color: var(--color-text-2); }
</style>
