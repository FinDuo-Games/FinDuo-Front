<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronLeft, MoreHorizontal, SendHorizontal, UserPlus, Check } from 'lucide-vue-next'
import Avatar from '@/shared/components/Avatar.vue'
import { gameById } from '@/domain/games'
import { animate, bounce, drop } from '@/shared/lib/motion'
import { useFinduo } from '@/stores/finduo'

const props = defineProps<{ id: string }>()
const store = useFinduo()
const router = useRouter()

const card = computed(() => store.cardById(props.id))
const match = computed(() => store.matchFor(props.id))
const game = computed(() => (card.value ? gameById(card.value.game) : undefined))

const draft = ref('')
const log = ref<HTMLElement | null>(null)
const menuOpen = ref(false)
const notice = ref('')

const canInvite = computed(() => {
  const l = store.lobby
  if (!l || !card.value || l.game !== card.value.game) return false
  return !l.invited.includes(props.id) && store.seatsTaken + store.seatsOf(props.id) <= l.size
})
const invited = computed(() => store.lobby?.invited.includes(props.id) ?? false)

async function scrollEnd() {
  await nextTick()
  log.value?.scrollTo({ top: log.value.scrollHeight, behavior: 'smooth' })
}
onMounted(() => { store.markRead(props.id); scrollEnd() })
watch(() => match.value?.messages.length, () => { store.markRead(props.id); scrollEnd() })

function send(e?: Event) {
  if (!draft.value.trim()) return
  bounce((e?.target as HTMLElement | null)?.querySelector('.send'))
  store.send(props.id, draft.value)
  draft.value = ''
}
function invite() {
  if (store.invite(props.id)) notice.value = `${card.value?.name} entrou no seu grupo.`
}
function unmatch() {
  store.unmatch(props.id)
  router.replace('/matches')
}

/* mensagem nova entra com mola, do lado de quem mandou */
const msgEnter = (el: Element, done: () => void) => {
  const mine = el.classList.contains('msg--me')
  animate(el, { opacity: [0, 1], x: [mine ? 24 : -24, 0], scale: [0.9, 1] }, { type: 'spring', stiffness: 500, damping: 30 }).finished.then(done)
}

const timeFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
</script>

<template>
  <header class="topbar chat-top">
    <RouterLink to="/matches" class="icon-btn" aria-label="Voltar pros matches">
      <ChevronLeft :size="26" aria-hidden="true" />
    </RouterLink>
    <template v-if="card">
      <Avatar :name="card.name" :photo="card.members[0]?.photo" :size="40" />
      <div class="who">
        <h1 class="who-name">{{ card.name }}</h1>
        <p class="who-meta">{{ game?.name }} · {{ card.rank }}</p>
      </div>
      <button class="icon-btn" aria-label="Mais opções" :aria-expanded="menuOpen" @click="menuOpen = !menuOpen">
        <MoreHorizontal :size="22" aria-hidden="true" />
      </button>
    </template>
  </header>

  <main v-if="!card || !match" class="page">
    <div class="state">
      <h2>Conversa não encontrada</h2>
      <p>Esse match foi desfeito ou nunca existiu.</p>
      <RouterLink to="/matches" class="btn">Ver matches</RouterLink>
    </div>
  </main>

  <main v-else class="chat">
    <Transition :css="false" @enter="drop.enter" @leave="drop.leave">
    <div v-if="menuOpen" class="menu">
      <p class="menu-text">Desfazer o match apaga a conversa pros dois.</p>
      <div class="menu-actions">
        <button class="btn btn--ghost btn--sm" @click="menuOpen = false">Cancelar</button>
        <button class="btn btn--danger btn--sm" @click="unmatch">Desfazer match</button>
      </div>
    </div>
    </Transition>

    <div v-if="canInvite || invited || !store.lobby" class="toolbar">
      <button v-if="canInvite" class="btn btn--sm" @click="invite">
        <UserPlus :size="16" aria-hidden="true" /> Chamar pro meu grupo
      </button>
      <span v-else-if="invited" class="in-group"><Check :size="16" aria-hidden="true" /> Está no seu grupo</span>
      <RouterLink v-else to="/grupo" class="btn btn--ghost btn--sm">Abrir um grupo</RouterLink>
    </div>
    <p class="visually-hidden" aria-live="polite">{{ notice }}</p>

    <ol ref="log" class="log" aria-label="Mensagens" aria-live="polite">
      <li class="intro">
        <Avatar :name="card.name" :photo="card.members[0]?.photo" :size="72" />
        <span>Vocês deram match. Combinem horário e jogo.</span>
      </li>
      <TransitionGroup :css="false" @enter="msgEnter">
      <li v-for="(msg, i) in match.messages" :key="i" class="msg" :class="`msg--${msg.from}`">
        <span class="bubble">{{ msg.text }}</span>
        <time class="msg-time" :datetime="new Date(msg.at).toISOString()">{{ timeFmt.format(msg.at) }}</time>
      </li>
      </TransitionGroup>
    </ol>

    <form class="composer" @submit.prevent="send($event)">
      <label class="visually-hidden" for="msg">Mensagem</label>
      <input id="msg" v-model="draft" class="composer-input" autocomplete="off" placeholder="Mensagem" maxlength="500" />
      <button class="send" type="submit" :disabled="!draft.trim()" aria-label="Enviar">
        <SendHorizontal :size="20" aria-hidden="true" />
      </button>
    </form>
  </main>
</template>

<style scoped>
.chat-top { justify-content: flex-start; gap: var(--space-xs); padding-left: var(--space-xs); border-bottom: 1px solid var(--color-line); }
.who { flex: 1; min-width: 0; }
.who-name { font-size: var(--text-md); font-weight: 600; overflow-wrap: anywhere; }
.who-meta { color: var(--color-muted); font-size: var(--text-xs); }

.chat { flex: 1; display: flex; flex-direction: column; min-height: 0; height: calc(100dvh - var(--topbar-h) - env(safe-area-inset-top)); }
.menu { display: grid; gap: var(--space-sm); padding: var(--space-md); background: var(--color-surface); border-bottom: 1px solid var(--color-line); }
.menu-text { font-size: var(--text-sm); color: var(--color-text-2); }
.menu-actions { display: flex; gap: var(--space-xs); justify-content: flex-end; }
.toolbar { display: flex; justify-content: center; padding: var(--space-sm) var(--space-md) 0; }
.in-group { display: inline-flex; align-items: center; gap: var(--space-2xs); color: var(--color-like); font-weight: 500; font-size: var(--text-sm); }

.log { flex: 1; overflow-y: auto; list-style: none; margin: 0; padding: var(--space-md); display: flex; flex-direction: column; gap: var(--space-xs); }
.intro { align-self: center; display: grid; justify-items: center; gap: var(--space-sm); text-align: center; color: var(--color-muted); font-size: var(--text-sm); padding: var(--space-lg) 0; }
.msg { display: grid; gap: 2px; max-width: 78%; }
.msg--them { align-self: flex-start; }
.msg--me { align-self: flex-end; justify-items: end; }
.bubble { padding: var(--space-xs) var(--space-md); border-radius: var(--radius-lg); overflow-wrap: anywhere; line-height: 1.4; }
.msg--them .bubble { background: var(--color-surface-2); border-bottom-left-radius: 6px; }
.msg--me .bubble { background: var(--gradient-brand); color: #fff; border-bottom-right-radius: 6px; }
.msg-time { color: var(--color-muted); font-size: 0.6875rem; font-variant-numeric: tabular-nums; padding-inline: var(--space-2xs); }

.composer {
  display: flex; align-items: center; gap: var(--space-xs);
  padding: var(--space-xs) var(--space-md) calc(var(--space-sm) + env(safe-area-inset-bottom));
}
.composer-input {
  flex: 1; min-width: 0;
  min-height: var(--control-h);
  padding: 0 var(--space-md);
  border: 1px solid var(--color-line-strong);
  border-radius: var(--radius-btn);
  background: var(--color-surface);
  color: var(--color-text);
}
.composer-input:focus-visible { outline: none; border-color: var(--color-focus); }
.composer-input::placeholder { color: var(--color-muted); }
.send {
  flex: none; width: var(--control-h); height: var(--control-h);
  display: grid; place-items: center;
  border: 0; border-radius: var(--radius-btn);
  background: var(--gradient-brand); color: #fff; cursor: pointer;
  transition: transform var(--dur-micro) var(--ease-spring), opacity var(--dur-micro);
}
.send:active:not(:disabled) { transform: scale(0.9); }
.send:disabled { background: var(--color-surface-2); color: var(--color-muted); cursor: not-allowed; }

</style>
