<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { CalendarClock, CalendarX, Check, Crown, Lock, Megaphone, Mic, Monitor, Pencil, Play, Send, Square, Star, Timer, UserPlus, Users, X } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import LoadingSkeleton from '@/shared/components/LoadingSkeleton.vue'
import Avatar from '@/shared/components/Avatar.vue'
import GameBadge from '@/shared/components/GameBadge.vue'
import StatusIndicator from '@/shared/components/StatusIndicator.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import PickUserSheet from '@/shared/components/PickUserSheet.vue'
import ReviewSheet from '@/shared/components/ReviewSheet.vue'
import PostComposer from '@/shared/components/PostComposer.vue'
import Sheet from '@/shared/components/Sheet.vue'
import { rankRangeLabel } from '@/domain/games'
import { STATUS_LABEL, freeSeats, isActive } from '@/domain/parties'
import { dayLabel, durationLabel } from '@/domain/time'
import { ME, type Result, type UserId } from '@/domain/types'
import { usePartiesStore } from '@/stores/parties'
import { useChat } from '@/stores/chat'
import { useFinduo } from '@/stores/finduo'
import { useReputation } from '@/stores/safety'
import { availabilityService } from '@/services/availability.service'
import { nameOf, photoOf, presenceOf } from '@/services/users.service'
import { communityById } from '@/services/communities.service'
import { confirmAction, feedback, simulatedLoad } from '@/shared/composables/feedback'

const props = defineProps<{ id: string }>()
const parties = usePartiesStore()
const chat = useChat()
const store = useFinduo()
const rep = useReputation()
const router = useRouter()

const p = computed(() => parties.get(props.id))
const status = computed(() => (p.value ? parties.statusOf(p.value) : 'cancelada'))
const host = computed(() => p.value?.hostId === ME)
const inIt = computed(() => !!p.value?.participants.includes(ME))
const invited = computed(() => !!p.value?.invites.includes(ME))
const requested = computed(() => !!p.value?.requests.includes(ME))
const active = computed(() => isActive(status.value))
const blocker = computed(() => (p.value ? parties.blocker(p.value) : null))
const community = computed(() => (p.value?.communityId ? communityById(p.value.communityId) : undefined))
const link = (id: UserId) => (id === ME ? '/perfil' : `/jogador/${id}`)

/* convidar: matches, favoritos e quem está on, que ainda não estão na partida */
const inviteOpen = ref(false)
const invitable = computed(() => {
  const ids = new Set<UserId>([...chat.conversations.flatMap((c) => chat.peerOf(c)?.userIds ?? []), ...store.favorites, ...availabilityService.lookingNow({ game: p.value?.game, includeOnline: true }).map((x) => x.user.id)])
  return [...ids].filter((id) => id !== ME)
})
const inviteBlocker = (id: UserId) => (p.value?.participants.includes(id) ? 'Já está na partida' : p.value?.invites.includes(id) ? 'Convite enviado' : null)
function invite(id: UserId) {
  feedback(parties.invite(props.id, id), `Convite enviado pra ${nameOf(id)}. Resposta em instantes (simulação).`)
}

async function act(kind: 'cancel' | 'leave' | 'start' | 'finish') {
  if (kind === 'cancel' && !(await confirmAction({ title: 'Cancelar a partida?', body: 'Todo mundo sai e ela vai pro histórico como cancelada.', confirm: 'Cancelar partida', danger: true }))) return
  if (kind === 'leave' && !(await confirmAction({ title: 'Sair da partida?', body: 'Sua vaga fica livre pra outra pessoa.', confirm: 'Sair', danger: true }))) return
  if (kind === 'finish' && !(await confirmAction({ title: 'Encerrar a partida?', body: 'Ela vai pro histórico e quem jogou pode se avaliar.', confirm: 'Encerrar' }))) return
  const r: Result<unknown> = kind === 'cancel' ? parties.cancel(props.id) : kind === 'leave' ? parties.leave(props.id) : kind === 'start' ? parties.start(props.id) : parties.finish(props.id)
  feedback(r, { cancel: 'Partida cancelada.', leave: 'Você saiu da partida.', start: 'Partida em andamento. Bom jogo!', finish: 'Partida encerrada. Avalie quem jogou com você.' }[kind])
}
async function remove(id: UserId) {
  if (await confirmAction({ title: `Tirar ${nameOf(id)}?`, confirm: 'Tirar', danger: true })) feedback(parties.removeParticipant(props.id, id), `${nameOf(id)} saiu da partida.`)
}

/* avaliar depois de jogar */
const reviewing = ref<UserId | null>(null)
const reviewed = (id: UserId) => rep.given().some((r) => r.toId === id)

/* divulgar */
const composer = ref(false)
const shareOpen = ref(false)
function sendTo(convId: string) {
  if (!p.value) return
  if (feedback(chat.send(convId, { kind: 'party', text: p.value.title, ref: p.value.id }), 'Convite pra partida enviado na conversa.')) shareOpen.value = false
}

const load = simulatedLoad()
</script>

<template>
  <AppHeader title="Partida" back="/partidas" />
  <main v-if="load.loading" class="page"><LoadingSkeleton variant="detail" :rows="3" /></main>
  <main v-else class="page">
    <EmptyState v-if="!p" :icon="CalendarX" title="Partida não encontrada" text="Ela foi apagada ou o link está errado.">
      <RouterLink to="/partidas" class="btn">Ver partidas</RouterLink>
    </EmptyState>

    <template v-else>
      <section class="panel panel--brand hero" aria-labelledby="party-title">
        <div class="hero-top">
          <GameBadge :game="p.game" name />
          <span class="st" :class="`st--${status}`">{{ STATUS_LABEL[status] }}</span>
        </div>
        <p class="mode">{{ p.mode }} <span v-if="p.visibility === 'privada'" class="row-wrap"><Lock :size="12" aria-hidden="true" /> privada</span></p>
        <h2 id="party-title" class="title">{{ p.title }}</h2>
        <p v-if="p.description" class="desc">{{ p.description }}</p>
        <ul class="facts">
          <li><CalendarClock :size="15" aria-hidden="true" /> {{ dayLabel(p.date) }}, {{ p.time }}</li>
          <li><Timer :size="15" aria-hidden="true" /> {{ durationLabel(p.durationMin) }}</li>
          <li><Users :size="15" aria-hidden="true" /> {{ rankRangeLabel(p.rankMin, p.rankMax) }}</li>
          <li><Monitor :size="15" aria-hidden="true" /> {{ p.platform }}</li>
          <li><Mic :size="15" aria-hidden="true" /> Mic {{ p.mic === 'obrigatorio' ? 'obrigatório' : 'opcional' }}</li>
        </ul>
        <div class="row-wrap">
          <RouterLink :to="link(p.hostId)" class="host"><Avatar :name="nameOf(p.hostId)" :photo="photoOf(p.hostId)" :size="24" /> {{ host ? 'Você organiza' : `Organizada por ${nameOf(p.hostId)}` }}</RouterLink>
          <RouterLink v-if="community" :to="`/comunidades/${community.id}`" class="tag">{{ community.emoji }} {{ community.name }}</RouterLink>
          <span v-if="p.demo" class="demo-tag">demo</span>
        </div>
      </section>

      <!-- ações pra você -->
      <section class="section" aria-label="Ações">
        <template v-if="invited && active">
          <p class="notice">{{ nameOf(p.hostId) }} te convidou pra essa partida.</p>
          <div class="two">
            <button class="btn btn--ghost" @click="feedback(parties.declineInvite(p.id), 'Convite recusado.')"><X :size="16" aria-hidden="true" /> Recusar</button>
            <button class="btn" @click="feedback(parties.acceptInvite(p.id), 'Você entrou na partida!')"><Check :size="16" aria-hidden="true" /> Aceitar</button>
          </div>
        </template>
        <template v-else-if="host && active">
          <div class="two">
            <button class="btn" @click="inviteOpen = true"><UserPlus :size="16" aria-hidden="true" /> Convidar</button>
            <RouterLink :to="`/partidas/${p.id}/editar`" class="btn btn--ghost"><Pencil :size="16" aria-hidden="true" /> Editar</RouterLink>
          </div>
          <div class="two">
            <button v-if="status !== 'em-andamento'" class="btn btn--ghost" @click="act('start')"><Play :size="16" aria-hidden="true" /> Iniciar</button>
            <button class="btn btn--ghost" @click="act('finish')"><Square :size="15" aria-hidden="true" /> Encerrar</button>
          </div>
          <button class="btn btn--danger btn--block" @click="act('cancel')">Cancelar partida</button>
        </template>
        <template v-else-if="inIt && active">
          <p class="notice"><Check :size="16" aria-hidden="true" /> Você está nessa partida.</p>
          <button class="btn btn--danger btn--block" @click="act('leave')">Sair da partida</button>
        </template>
        <template v-else-if="requested && active">
          <p class="notice">Pedido enviado. {{ nameOf(p.hostId) }} responde em instantes (simulação).</p>
          <button class="btn btn--ghost btn--block" @click="feedback(parties.cancelRequest(p.id), 'Pedido cancelado.')">Cancelar pedido</button>
        </template>
        <template v-else-if="active">
          <button class="btn btn--lg btn--block" :disabled="!!blocker" @click="feedback(parties.requestJoin(p.id), 'Pedido enviado!')">Pedir pra entrar</button>
          <p v-if="blocker" class="hint">{{ blocker }}</p>
        </template>
        <p v-else class="notice">{{ status === 'cancelada' ? 'Essa partida foi cancelada.' : 'Essa partida já acabou.' }}<template v-if="inIt && status === 'finalizada'"> Avalie quem jogou com você.</template></p>

        <div v-if="active && (inIt || host)" class="two">
          <button class="btn btn--ghost btn--sm" @click="composer = true"><Megaphone :size="15" aria-hidden="true" /> Divulgar no feed</button>
          <button class="btn btn--ghost btn--sm" :disabled="!chat.conversations.length" @click="shareOpen = true"><Send :size="15" aria-hidden="true" /> Mandar no chat</button>
        </div>
      </section>

      <!-- pedidos (anfitrião) -->
      <section v-if="host && p.requests.length && active" class="section" aria-labelledby="req-title">
        <div class="section-head"><h3 id="req-title" class="section-title">Pedidos pra entrar</h3><span class="count-badge">{{ p.requests.length }}</span></div>
        <ul class="item-list">
          <li v-for="id in p.requests" :key="id" class="item">
            <RouterLink :to="link(id)" class="who"><Avatar :name="nameOf(id)" :photo="photoOf(id)" :size="44" /></RouterLink>
            <span class="item-main"><span class="item-title">{{ nameOf(id) }}</span><span class="item-meta">quer entrar · <span class="demo-tag">simulação</span></span></span>
            <span class="item-actions">
              <button class="icon-btn" :aria-label="`Recusar ${nameOf(id)}`" @click="feedback(parties.decline(p.id, id), 'Pedido recusado.')"><X :size="18" aria-hidden="true" /></button>
              <button class="btn btn--sm" :disabled="!freeSeats(p)" @click="feedback(parties.approve(p.id, id), `${nameOf(id)} entrou.`)">Aprovar</button>
            </span>
          </li>
        </ul>
      </section>

      <!-- quem está -->
      <section class="section" aria-labelledby="who-title">
        <div class="section-head">
          <h3 id="who-title" class="section-title">Jogadores · {{ p.participants.length }}/{{ p.size }}</h3>
          <span v-if="freeSeats(p) && active" class="muted small">{{ freeSeats(p) }} {{ freeSeats(p) === 1 ? 'vaga' : 'vagas' }}</span>
        </div>
        <ul class="item-list">
          <li v-for="id in p.participants" :key="id" class="item">
            <RouterLink :to="link(id)" class="who">
              <span class="ava"><Avatar :name="nameOf(id)" :photo="photoOf(id)" :size="44" /><StatusIndicator :status="presenceOf(id)" class="ava-st" /></span>
            </RouterLink>
            <span class="item-main">
              <span class="item-title">{{ id === ME ? 'Você' : nameOf(id) }} <Crown v-if="id === p.hostId" :size="14" class="crown" aria-label="Anfitrião" /></span>
            </span>
            <span class="item-actions">
              <template v-if="status === 'finalizada' && inIt && id !== ME">
                <span v-if="reviewed(id)" class="muted xsmall">Avaliado</span>
                <button v-else class="btn btn--ghost btn--sm" @click="reviewing = id"><Star :size="14" aria-hidden="true" /> Avaliar</button>
              </template>
              <button v-else-if="host && id !== ME && active" class="icon-btn" :aria-label="`Tirar ${nameOf(id)}`" @click="remove(id)"><X :size="18" aria-hidden="true" /></button>
            </span>
          </li>
        </ul>
        <p v-if="p.invites.length && host" class="muted small">Convidados esperando resposta: {{ p.invites.map(nameOf).join(', ') }}</p>
      </section>
    </template>
  </main>

  <PickUserSheet :open="inviteOpen" title="Convidar pra partida" :users="invitable" :disabled="inviteBlocker" empty="Dê match ou favorite alguém pra convidar." @close="inviteOpen = false" @pick="invite" />
  <ReviewSheet :open="!!reviewing" :user-id="reviewing ?? ''" @close="reviewing = null" />
  <PostComposer :open="composer" :party-id="id" @close="composer = false" />
  <Sheet :open="shareOpen" title="Mandar numa conversa" @close="shareOpen = false">
    <ul class="item-list">
      <li v-for="c in chat.conversations" :key="c.id" class="item">
        <Avatar :name="chat.peerOf(c)?.name ?? ''" :photo="chat.peerOf(c)?.photo" :size="40" />
        <span class="item-main"><span class="item-title">{{ chat.peerOf(c)?.name }}</span></span>
        <button class="btn btn--sm" @click="sendTo(c.id)">Enviar</button>
      </li>
    </ul>
  </Sheet>
</template>

<style scoped>
.hero { gap: var(--space-xs); }
.hero-top { display: flex; align-items: center; justify-content: space-between; gap: var(--space-sm); }
.mode { display: flex; align-items: center; gap: var(--space-xs); color: var(--color-text-2); font-size: var(--text-sm); font-weight: 600; }
.title { font-size: var(--text-2xl); font-weight: 800; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.desc { color: var(--color-text-2); white-space: pre-line; }
.facts { list-style: none; margin: var(--space-xs) 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px var(--space-md); font-size: var(--text-sm); color: var(--color-text-2); }
.facts li { display: flex; align-items: center; gap: 6px; min-width: 0; }
.host { display: inline-flex; align-items: center; gap: 6px; font-size: var(--text-sm); font-weight: 600; color: var(--color-text); text-decoration: none; }
.tag { text-decoration: none; }
.st { padding: 3px 10px; border-radius: var(--radius-full); font-size: var(--text-xs); font-weight: 700; }
.st--aberta { background: color-mix(in srgb, var(--color-like) 18%, transparent); color: #86efac; }
.st--completa { background: color-mix(in srgb, var(--color-warn) 18%, transparent); color: #fcd34d; }
.st--em-andamento { background: color-mix(in srgb, var(--color-brand-2) 26%, transparent); color: #ddd6fe; }
.st--finalizada, .st--cancelada { background: var(--color-surface-3); color: var(--color-muted); }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-xs); }
.who { flex: none; border-radius: 50%; }
.ava { position: relative; display: block; }
.ava-st { position: absolute; right: 0; bottom: 0; }
.crown { color: var(--color-undo); }
</style>
