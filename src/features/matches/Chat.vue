<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  Ban, CalendarClock, Check, CheckCheck, ChevronLeft, Clock, Flag, ImagePlus, Link2, MoreHorizontal, Newspaper, Paperclip,
  SendHorizontal, Unlink, UserPlus, UserRound, Users,
} from 'lucide-vue-next'
import Avatar from '@/shared/components/Avatar.vue'
import LoadingSkeleton from '@/shared/components/LoadingSkeleton.vue'
import MediaImg from '@/shared/components/MediaImg.vue'
import Sheet from '@/shared/components/Sheet.vue'
import Toggle from '@/shared/components/Toggle.vue'
import ReportSheet from '@/shared/components/ReportSheet.vue'
import { gameLabel } from '@/domain/games'
import { dayLabel } from '@/domain/time'
import { effectiveStatus, isActive } from '@/domain/parties'
import { ME, type ChatMessage, type MessageStatus } from '@/domain/types'
import { db } from '@/services/local/db'
import { putMedia } from '@/services/local/media'
import { nameOf, photoOf, userOf } from '@/services/users.service'
import { partyById } from '@/services/parties.service'
import { postById } from '@/services/feed.service'
import { useChat } from '@/stores/chat'
import { useGroup } from '@/stores/group'
import { useSafety } from '@/stores/safety'
import { animate, bounce, drop, reduceMotion } from '@/shared/lib/motion'
import { readPhoto } from '@/shared/lib/photo'
import { confirmAction, feedback, simulatedLoad, toast } from '@/shared/composables/feedback'

const props = defineProps<{ id: string }>()
const chat = useChat()
const group = useGroup()
const safety = useSafety()
const router = useRouter()

const conv = computed(() => chat.get(props.id))
const peer = computed(() => (conv.value ? chat.peerOf(conv.value) : null))
const blocked = computed(() => !!peer.value?.userIds.some((id) => safety.blocked.includes(id)))
const typing = computed(() => chat.isTyping(props.id))

const draft = ref('')
const load = simulatedLoad(260)
const log = ref<HTMLElement | null>(null)
const menuOpen = ref(false)
const attachOpen = ref(false)
const reportOpen = ref(false)
const reportMsg = ref<ChatMessage | null>(null)

/* chamar pro grupo (só pra match com card) */
const cardId = computed(() => (conv.value?.kind === 'match' ? conv.value.peerId : undefined))
const canInvite = computed(() => !!cardId.value && !!group.group && group.canManage && group.group.game === peer.value?.game && !group.group.invited.includes(cardId.value) && group.fits(cardId.value))
const inGroup = computed(() => !!cardId.value && !!group.group?.invited.includes(cardId.value))

async function scrollEnd() {
  await nextTick()
  log.value?.scrollTo({ top: log.value.scrollHeight, behavior: reduceMotion() ? 'auto' : 'smooth' })
}
onMounted(() => { chat.setActive(props.id); chat.markRead(props.id); scrollEnd() })
watch(() => load.loading, (l) => { if (!l) void scrollEnd() })
onBeforeUnmount(() => chat.setActive(null))
watch(() => conv.value?.messages.length, () => { chat.markRead(props.id); scrollEnd() })
watch(typing, scrollEnd)

function send(input: Parameters<typeof chat.send>[1], e?: Event) {
  const r = chat.send(props.id, input)
  if (!feedback(r)) return false
  if (e) bounce((e.currentTarget as HTMLElement | null)?.querySelector('.send'))
  return true
}
function submit(e: Event) {
  if (!draft.value.trim()) return
  if (send({ text: draft.value }, e)) draft.value = ''
}

/* anexos */
async function pickImage(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  attachOpen.value = false
  if (!file) return
  try {
    const url = await readPhoto(file, 900, 0.75)
    const mediaId = await putMedia(url)
    send({ kind: 'image', text: draft.value.trim(), mediaId })
    draft.value = ''
  } catch (err) {
    toast(err instanceof Error ? err.message : 'Não deu pra abrir essa imagem.', 'erro')
  }
}
const myParties = computed(() => db.parties.filter((p) => (p.hostId === ME || p.participants.includes(ME)) && isActive(effectiveStatus(p))))
function shareProfile() {
  send({ kind: 'profile', text: db.me.tag || 'Meu perfil', ref: ME })
  attachOpen.value = false
}
function shareParty(id: string) {
  const p = partyById(id)
  if (p) send({ kind: 'party', text: p.title, ref: id })
  attachOpen.value = false
}
function shareGroup() {
  if (group.group) send({ kind: 'group', text: group.group.name, ref: group.inviteLink() })
  attachOpen.value = false
}

function invite() {
  if (cardId.value) feedback(group.invite(cardId.value), `${peer.value?.name} entrou no seu grupo.`)
}
async function unmatch() {
  menuOpen.value = false
  if (!(await confirmAction({ title: 'Desfazer o match?', body: 'A conversa some pros dois e o card sai do seu grupo.', confirm: 'Desfazer match', danger: true }))) return
  chat.unmatch(props.id)
  router.replace('/matches')
}
async function block() {
  menuOpen.value = false
  const who = peer.value?.profileId ?? peer.value?.userIds[0]
  if (!who) return
  if (!(await confirmAction({ title: `Bloquear ${peer.value?.name}?`, body: 'Você deixa de ver essa pessoa no deck, no feed e nas conversas. Dá pra desbloquear em Privacidade.', confirm: 'Bloquear', danger: true }))) return
  if (feedback(safety.block(who), `${peer.value?.name} bloqueado.`)) router.replace('/matches')
}
function report(m?: ChatMessage) {
  menuOpen.value = false
  reportMsg.value = m ?? null
  reportOpen.value = true
}
function onReported() {
  if (reportMsg.value) chat.reportMessage(props.id, reportMsg.value.id)
}

/* mensagem nova entra com mola, do lado de quem mandou */
const msgEnter = (el: Element, done: () => void) => {
  if (reduceMotion()) return done()
  const mine = el.classList.contains('msg--me')
  animate(el, { opacity: [0, 1], x: [mine ? 24 : -24, 0], scale: [0.9, 1] }, { type: 'spring', stiffness: 500, damping: 30 }).finished.then(done)
}

const timeFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const STATUS: Record<MessageStatus, { icon: unknown; label: string }> = {
  enviando: { icon: Clock, label: 'Enviando' },
  enviada: { icon: Check, label: 'Enviada' },
  entregue: { icon: CheckCheck, label: 'Entregue' },
  lida: { icon: CheckCheck, label: 'Lida' },
  falhou: { icon: Flag, label: 'Falhou' },
}
const lastMine = computed(() => [...(conv.value?.messages ?? [])].reverse().find((m) => m.from === ME)?.id)
const host = (url?: string) => {
  try {
    return url ? new URL(url).host : ''
  } catch {
    return url ?? ''
  }
}
</script>

<template>
  <header class="topbar chat-top">
    <RouterLink to="/matches" class="icon-btn" aria-label="Voltar pros matches"><ChevronLeft :size="26" aria-hidden="true" /></RouterLink>
    <template v-if="peer">
      <RouterLink :to="peer.profileId ? `/jogador/${peer.profileId}` : '/matches'" class="who-link" :aria-label="`Ver perfil de ${peer.name}`">
        <Avatar :name="peer.name" :photo="peer.photo" :size="40" />
        <span class="who">
          <span class="who-name">{{ peer.name }}</span>
          <span class="who-meta">{{ typing ? 'digitando…' : `${gameLabel(peer.game ?? '')} · ${peer.subtitle}` }}</span>
        </span>
      </RouterLink>
      <button class="icon-btn" aria-label="Mais opções" :aria-expanded="menuOpen" @click="menuOpen = !menuOpen"><MoreHorizontal :size="22" aria-hidden="true" /></button>
    </template>
  </header>

  <main v-if="load.loading" class="chat"><LoadingSkeleton variant="chat" :rows="6" /></main>
  <main v-else-if="!conv || !peer" class="page">
    <div class="state">
      <h2>Conversa não encontrada</h2>
      <p>Esse match foi desfeito ou nunca existiu.</p>
      <RouterLink to="/matches" class="btn">Ver matches</RouterLink>
    </div>
  </main>

  <main v-else class="chat">
    <Transition :css="false" @enter="drop.enter" @leave="drop.leave">
      <div v-if="menuOpen" class="menu">
        <RouterLink v-if="peer.profileId" :to="`/jogador/${peer.profileId}`" class="menu-item"><UserRound :size="18" aria-hidden="true" /> Ver perfil</RouterLink>
        <div class="menu-item menu-toggle">
          <Toggle :model-value="chat.simulations" label="Respostas simuladas" description="Jogadores de demonstração respondem sozinhos. Desligue pra conversar sem respostas automáticas." @update:model-value="(v) => safety.update({ simulations: v })" />
        </div>
        <button class="menu-item" @click="report()"><Flag :size="18" aria-hidden="true" /> Denunciar perfil</button>
        <button class="menu-item danger" @click="block"><Ban :size="18" aria-hidden="true" /> Bloquear</button>
        <button v-if="conv.kind === 'match'" class="menu-item danger" @click="unmatch"><Unlink :size="18" aria-hidden="true" /> Desfazer match</button>
      </div>
    </Transition>

    <div v-if="canInvite || inGroup" class="toolbar">
      <button v-if="canInvite" class="btn btn--sm" @click="invite"><UserPlus :size="16" aria-hidden="true" /> Chamar pro meu grupo</button>
      <span v-else class="in-group"><Check :size="16" aria-hidden="true" /> Está no seu grupo</span>
    </div>

    <ol ref="log" class="log" aria-label="Mensagens" aria-live="polite">
      <li class="intro">
        <Avatar :name="peer.name" :photo="peer.photo" :size="72" />
        <span>{{ conv.kind === 'match' ? 'Vocês deram match. Combinem horário e jogo.' : `Conversa direta com ${peer.name}.` }}</span>
        <span v-if="chat.simulations && !conv.remoteMatchId" class="demo-tag">respostas deste jogador são simuladas</span>
      </li>
      <TransitionGroup :css="false" @enter="msgEnter">
        <li v-for="m in conv.messages" :key="m.id" class="msg" :class="m.from === ME ? 'msg--me' : 'msg--them'">
          <span v-if="peer.userIds.length > 1 && m.from !== ME" class="msg-from">{{ nameOf(m.from) }}</span>

          <span v-if="m.kind === 'image'" class="bubble bubble--media">
            <span class="img"><MediaImg v-if="m.mediaId" :id="m.mediaId" alt="Imagem enviada" /></span>
            <span v-if="m.text" class="cap">{{ m.text }}</span>
          </span>
          <a v-else-if="m.kind === 'link'" class="bubble bubble--link" :href="m.ref" target="_blank" rel="noopener noreferrer nofollow">
            <span>{{ m.text }}</span>
            <span class="card-line"><Link2 :size="14" aria-hidden="true" /> {{ host(m.ref) }} · abre fora do FinDuo</span>
          </a>
          <RouterLink v-else-if="m.kind === 'profile'" :to="m.ref === ME ? '/perfil' : `/jogador/${m.ref}`" class="bubble bubble--card">
            <Avatar :name="nameOf(m.ref ?? '')" :photo="photoOf(m.ref ?? '')" :size="36" />
            <span class="card-main"><span class="card-title">{{ nameOf(m.ref ?? '') }}</span><span class="card-line">Perfil compartilhado</span></span>
          </RouterLink>
          <RouterLink v-else-if="m.kind === 'party'" :to="`/partidas/${m.ref}`" class="bubble bubble--card">
            <span class="card-ico"><CalendarClock :size="18" aria-hidden="true" /></span>
            <span class="card-main">
              <span class="card-title">{{ partyById(m.ref ?? '')?.title ?? m.text }}</span>
              <span class="card-line">{{ partyById(m.ref ?? '') ? `${dayLabel(partyById(m.ref ?? '')!.date)}, ${partyById(m.ref ?? '')!.time} · Ver partida` : 'Partida removida' }}</span>
            </span>
          </RouterLink>
          <span v-else-if="m.kind === 'group'" class="bubble bubble--card">
            <span class="card-ico"><Users :size="18" aria-hidden="true" /></span>
            <span class="card-main"><span class="card-title">Convite pro grupo {{ m.text }}</span><span class="card-line">{{ m.ref }} (link de demonstração)</span></span>
          </span>
          <RouterLink v-else-if="m.kind === 'post'" :to="`/feed/${m.ref}`" class="bubble bubble--card">
            <span class="card-ico"><Newspaper :size="18" aria-hidden="true" /></span>
            <span class="card-main"><span class="card-title">{{ postById(m.ref ?? '') ? nameOf(postById(m.ref ?? '')!.authorId) : 'Publicação' }}</span><span class="card-line">{{ postById(m.ref ?? '')?.text || m.text }}</span></span>
          </RouterLink>
          <span v-else class="bubble">{{ m.text }}</span>

          <span class="msg-meta">
            <time :datetime="new Date(m.at).toISOString()">{{ timeFmt.format(m.at) }}</time>
            <template v-if="m.from === ME && m.id === lastMine">
              <component :is="STATUS[m.status].icon" :size="13" :class="{ read: m.status === 'lida' }" aria-hidden="true" />
              <span class="st-label">{{ STATUS[m.status].label }}</span>
            </template>
            <span v-if="m.simulated" class="sim">simulação</span>
            <span v-if="m.reported" class="sim">denunciada</span>
            <button v-if="m.from !== ME && !m.reported" class="flag" :aria-label="`Denunciar mensagem de ${nameOf(m.from)}`" @click="report(m)"><Flag :size="12" aria-hidden="true" /></button>
          </span>
        </li>
      </TransitionGroup>
      <li v-if="typing" class="msg msg--them" aria-label="Digitando">
        <span class="bubble typing"><i /><i /><i /></span>
      </li>
    </ol>

    <div v-if="blocked" class="blocked">
      <p>Você bloqueou {{ peer.name }}.</p>
      <button class="btn btn--sm" @click="peer.userIds.forEach((id) => safety.unblock(id))">Desbloquear</button>
    </div>
    <form v-else class="composer" @submit.prevent="submit($event)">
      <button type="button" class="icon-btn attach" aria-label="Anexar" @click="attachOpen = true"><Paperclip :size="20" aria-hidden="true" /></button>
      <label class="visually-hidden" for="msg">Mensagem</label>
      <input id="msg" v-model="draft" class="composer-input" autocomplete="off" placeholder="Mensagem" maxlength="500" />
      <button class="send" type="submit" :disabled="!draft.trim()" aria-label="Enviar"><SendHorizontal :size="20" aria-hidden="true" /></button>
    </form>
  </main>

  <Sheet :open="attachOpen" title="Compartilhar" @close="attachOpen = false">
    <ul class="item-list">
      <li>
        <label class="item attach-item">
          <span class="card-ico"><ImagePlus :size="18" aria-hidden="true" /></span>
          <span class="item-main"><span class="item-title">Imagem ou print</span><span class="item-meta">Fica salva neste aparelho</span></span>
          <input type="file" accept="image/*" class="visually-hidden" @change="pickImage" />
        </label>
      </li>
      <li><button class="item attach-item" @click="shareProfile"><span class="card-ico"><UserRound :size="18" aria-hidden="true" /></span><span class="item-main"><span class="item-title">Meu perfil</span></span></button></li>
      <li v-if="group.group"><button class="item attach-item" @click="shareGroup"><span class="card-ico"><Users :size="18" aria-hidden="true" /></span><span class="item-main"><span class="item-title">Convite pro grupo {{ group.group.name }}</span></span></button></li>
      <li v-for="p in myParties" :key="p.id"><button class="item attach-item" @click="shareParty(p.id)"><span class="card-ico"><CalendarClock :size="18" aria-hidden="true" /></span><span class="item-main"><span class="item-title">Partida: {{ p.title }}</span><span class="item-meta">{{ dayLabel(p.date) }}, {{ p.time }}</span></span></button></li>
    </ul>
    <p class="hint">Pra mandar um link, é só colar na mensagem.</p>
  </Sheet>

  <ReportSheet
    :open="reportOpen" :target="reportMsg ? 'mensagem' : 'perfil'" :target-id="reportMsg?.id ?? peer?.profileId ?? peer?.userIds[0] ?? ''"
    :label="reportMsg ? 'mensagem' : (userOf(peer?.profileId ?? '')?.tag ?? peer?.name ?? 'perfil')" :context="id"
    @close="reportOpen = false" @sent="onReported"
  />
</template>

<style scoped>
.chat-top { justify-content: flex-start; gap: var(--space-xs); padding-left: var(--space-xs); border-bottom: 1px solid var(--color-line); }
.who-link { flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--space-xs); color: inherit; text-decoration: none; }
.who { min-width: 0; display: grid; }
.who-name { font-size: var(--text-md); font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.who-meta { color: var(--color-muted); font-size: var(--text-xs); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.chat { flex: 1; display: flex; flex-direction: column; min-height: 0; height: calc(100dvh - var(--topbar-h) - env(safe-area-inset-top)); position: relative; }
.menu { position: absolute; z-index: 6; top: 0; left: 0; right: 0; display: grid; padding: var(--space-xs); background: var(--color-surface); border-bottom: 1px solid var(--color-line); box-shadow: 0 16px 40px rgb(0 0 0 / 0.5); }
.menu-item { display: flex; align-items: center; gap: var(--space-sm); padding: var(--space-sm); border: 0; border-radius: var(--radius-md); background: none; color: var(--color-text); text-decoration: none; text-align: left; cursor: pointer; font-size: var(--text-sm); }
.menu-item:hover { background: var(--color-surface-2); }
.menu-toggle { display: block; cursor: default; }
.menu-toggle:hover { background: none; }
.danger { color: var(--color-pass); }
.toolbar { display: flex; justify-content: center; padding: var(--space-sm) var(--space-md) 0; }
.in-group { display: inline-flex; align-items: center; gap: var(--space-2xs); color: var(--color-like); font-weight: 500; font-size: var(--text-sm); }

.log { flex: 1; overflow-y: auto; list-style: none; margin: 0; padding: var(--space-md); display: flex; flex-direction: column; gap: var(--space-xs); }
.intro { align-self: center; display: grid; justify-items: center; gap: var(--space-xs); text-align: center; color: var(--color-muted); font-size: var(--text-sm); padding: var(--space-lg) 0; }
.msg { display: grid; gap: 2px; max-width: 80%; }
.msg--them { align-self: flex-start; }
.msg--me { align-self: flex-end; justify-items: end; }
.msg-from { font-size: var(--text-xs); font-weight: 700; color: var(--color-brand-2); padding-inline: var(--space-2xs); }
.bubble { padding: var(--space-xs) var(--space-md); border-radius: var(--radius-lg); overflow-wrap: anywhere; line-height: 1.4; color: inherit; text-decoration: none; }
.msg--them .bubble { background: var(--color-surface-2); border-bottom-left-radius: 6px; }
.msg--me .bubble { background: var(--gradient-brand); color: var(--color-on-brand); border-bottom-right-radius: 6px; }
.bubble--media { padding: 4px; display: grid; gap: 4px; }
.img { display: block; width: min(60vw, 15rem); aspect-ratio: 4 / 3; border-radius: calc(var(--radius-lg) - 4px); overflow: hidden; background: rgb(0 0 0 / 0.2); }
.cap { padding: 0 var(--space-xs) var(--space-2xs); }
.bubble--link { display: grid; gap: 4px; }
.bubble--link span:first-child { text-decoration: underline; }
.bubble--card { display: flex; align-items: center; gap: var(--space-sm); min-width: 12rem; }
.card-ico { flex: none; width: 2.25rem; height: 2.25rem; display: grid; place-items: center; border-radius: var(--radius-md); background: rgb(0 0 0 / 0.25); color: var(--color-brand-2); }
.msg--me .card-ico { color: #fff; }
.card-main { display: grid; min-width: 0; }
.card-title { font-weight: 700; font-size: var(--text-sm); }
.card-line { display: inline-flex; align-items: center; gap: 4px; font-size: var(--text-xs); opacity: 0.8; overflow-wrap: anywhere; }
.msg-meta { display: inline-flex; align-items: center; gap: 4px; color: var(--color-muted); font-size: 0.6875rem; font-variant-numeric: tabular-nums; padding-inline: var(--space-2xs); }
.msg-meta .read { color: var(--color-brand-2); }
.st-label { font-size: 0.625rem; }
.sim { color: #fcd34d; }
.flag { display: grid; place-items: center; width: 1.25rem; height: 1.25rem; border: 0; border-radius: 4px; background: none; color: var(--color-muted); cursor: pointer; opacity: 0.6; }
.flag:hover, .flag:focus-visible { opacity: 1; color: var(--color-pass); }
.typing { display: inline-flex; gap: 4px; padding: var(--space-sm) var(--space-md); }
.typing i { width: 7px; height: 7px; border-radius: 50%; background: var(--color-muted); animation: blink 1.2s infinite ease-in-out; }
.typing i:nth-child(2) { animation-delay: 0.15s; }
.typing i:nth-child(3) { animation-delay: 0.3s; }
@keyframes blink { 0%, 80%, 100% { opacity: 0.3; transform: translateY(0); } 40% { opacity: 1; transform: translateY(-3px); } }

.blocked { display: flex; align-items: center; justify-content: space-between; gap: var(--space-sm); padding: var(--space-sm) var(--space-md) calc(var(--space-sm) + env(safe-area-inset-bottom)); border-top: 1px solid var(--color-line); color: var(--color-text-2); font-size: var(--text-sm); }
.composer { display: flex; align-items: center; gap: var(--space-xs); padding: var(--space-xs) var(--space-md) calc(var(--space-sm) + env(safe-area-inset-bottom)); }
.attach { flex: none; color: var(--color-text-2); }
.composer-input { flex: 1; min-width: 0; min-height: var(--control-h); padding: 0 var(--space-md); border: 1px solid var(--color-line-strong); border-radius: var(--radius-btn); background: var(--color-surface); color: var(--color-text); }
.composer-input:focus-visible { outline: none; border-color: var(--color-focus); }
.composer-input::placeholder { color: var(--color-muted); }
.send { flex: none; width: var(--control-h); height: var(--control-h); display: grid; place-items: center; border: 0; border-radius: var(--radius-btn); background: var(--gradient-brand); color: var(--color-on-brand); cursor: pointer; transition: transform var(--dur-micro) var(--ease-spring), opacity var(--dur-micro); }
.send:active:not(:disabled) { transform: scale(0.9); }
.send:disabled { background: var(--color-surface-2); color: var(--color-muted); cursor: not-allowed; }
.attach-item { width: 100%; border: 0; background: none; color: inherit; text-align: left; cursor: pointer; }
.attach-item:focus-within { outline: 2px solid var(--color-focus); outline-offset: 2px; border-radius: var(--radius-md); }
</style>
