<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { Gamepad2, HeartHandshake, X } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import LoadingSkeleton from '@/shared/components/LoadingSkeleton.vue'
import { simulatedLoad } from '@/shared/composables/feedback'
import Avatar from '@/shared/components/Avatar.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import { SIZE_LABEL, gameLabel } from '@/domain/games'
import { timeAgo } from '@/domain/time'
import { ME, type Card, type ChatMessage, type Conversation } from '@/domain/types'
import { clock } from '@/services/local/simulator'
import { useFinduo } from '@/stores/finduo'
import { useChat } from '@/stores/chat'
import { bounce, cascade, haptic } from '@/shared/lib/motion'

const store = useFinduo()
const chat = useChat()

const rows = computed(() =>
  chat.conversations
    .map((c) => {
      const peer = chat.peerOf(c)
      if (!peer) return null
      return { c, peer, last: c.messages[c.messages.length - 1], talked: c.kind === 'dm' || c.messages.some((m) => m.from === ME) }
    })
    .filter((r): r is NonNullable<typeof r> => r !== null),
)
const fresh = computed(() => rows.value.filter((r) => !r.talked))
const talking = computed(() => rows.value.filter((r) => r.talked && r.c.messages.length))

/* quem curtiu você: aberto pra todo mundo, sem plano */
function answer(card: Card, d: 'like' | 'pass', e: Event) {
  bounce(e.currentTarget as Element)
  if (d === 'like') haptic([20, 40, 30])
  store.decide(card, d)
}

const preview = (m?: ChatMessage) => {
  if (!m) return ''
  const prefix = m.from === ME ? 'Você: ' : ''
  const body = { text: m.text, link: m.text, image: '📷 Imagem', profile: '👤 Perfil compartilhado', party: `🎮 Partida: ${m.text}`, group: `👥 Convite pro grupo`, post: '📰 Publicação', system: m.text }[m.kind]
  return prefix + body
}
const meta = (c: Conversation, p: NonNullable<ReturnType<typeof chat.peerOf>>) =>
  c.kind === 'dm' ? `Conversa direta${p.game ? ` · ${gameLabel(p.game)}` : ''}` : p.card?.kind === 'group' ? `${gameLabel(p.game ?? '')} · Grupo de ${SIZE_LABEL[p.card.size].toLowerCase()}` : `${gameLabel(p.game ?? '')} · ${p.subtitle}`

const load = simulatedLoad()
const main = ref<HTMLElement | null>(null)
watch(() => load.loading, (l) => { if (!l) void nextTick(() => main.value && cascade(main.value.querySelectorAll('.bubble-link, .item, .empty-state > *'))) }, { immediate: true })

</script>

<template>
  <AppHeader title="Matches" />

  <main v-if="load.loading" class="page"><LoadingSkeleton variant="list" :rows="5" /></main>
  <main v-else ref="main" class="page">
    <EmptyState v-if="!rows.length && !store.likedYou.length" :icon="HeartHandshake" title="Nenhum match ainda" text="Quando alguém que você curtiu também curtir você, aparece aqui.">
      <RouterLink to="/" class="btn">Descobrir jogadores</RouterLink>
      <RouterLink to="/agora" class="btn btn--ghost">Quem está on agora</RouterLink>
    </EmptyState>

    <template v-else>
      <section v-if="store.likedYou.length" aria-labelledby="liked-title" class="section">
        <div class="section-head">
          <h2 id="liked-title" class="section-title">Curtiram você</h2>
          <span class="count-badge">{{ store.likedYou.length }}</span>
        </div>
        <ul class="item-list">
          <li v-for="card in store.likedYou" :key="card.id" class="item">
            <Avatar :name="card.name" :photo="card.members[0]?.photo" :size="52" />
            <span class="item-main">
              <span class="item-title">{{ card.name }}</span>
              <span class="item-meta">{{ gameLabel(card.game) }} · {{ card.kind === 'group' ? `Grupo de ${SIZE_LABEL[card.size].toLowerCase()}` : card.rank }}</span>
            </span>
            <span class="answers">
              <button class="answer answer--pass" :aria-label="`Passar ${card.name}`" @click="answer(card, 'pass', $event)"><X :size="20" :stroke-width="2.6" aria-hidden="true" /></button>
              <button class="answer answer--like" :aria-label="`Curtir ${card.name} de volta`" @click="answer(card, 'like', $event)"><Gamepad2 :size="20" :stroke-width="2.4" aria-hidden="true" /></button>
            </span>
          </li>
        </ul>
      </section>

      <section v-if="fresh.length" aria-labelledby="new-title" class="section">
        <h2 id="new-title" class="section-title">Novos matches</h2>
        <ul class="strip">
          <li v-for="r in fresh" :key="r.c.id">
            <RouterLink :to="`/matches/${r.c.id}`" class="bubble-link">
              <Avatar :name="r.peer.name" :photo="r.peer.photo" :size="68" :ring="r.c.unread > 0" />
              <span class="bubble-name">{{ r.peer.name }}</span>
            </RouterLink>
          </li>
        </ul>
      </section>

      <section aria-labelledby="msg-title" class="section">
        <h2 id="msg-title" class="section-title">Mensagens</h2>
        <p v-if="!talking.length" class="muted small">{{ fresh.length ? 'Puxe assunto com um dos seus matches novos.' : 'Curta alguém de volta pra começar a conversar.' }}</p>
        <ul v-else class="item-list">
          <li v-for="r in talking" :key="r.c.id">
            <RouterLink :to="`/matches/${r.c.id}`" class="item" :class="{ 'item--unread': r.c.unread > 0 }">
              <Avatar :name="r.peer.name" :photo="r.peer.photo" :size="52" />
              <span class="item-main">
                <span class="row-top">
                  <span class="item-title">{{ r.peer.name }}</span>
                  <time class="row-time" :datetime="new Date(r.last.at).toISOString()">{{ timeAgo(r.last.at, clock.coarse) }}</time>
                </span>
                <span class="item-meta xsmall">{{ meta(r.c, r.peer) }}</span>
                <span v-if="chat.isTyping(r.c.id)" class="row-last typing">digitando…</span>
                <span v-else class="row-last">{{ preview(r.last) }}</span>
              </span>
              <span v-if="r.c.unread" class="unread"><span class="visually-hidden">{{ r.c.unread }} não lidas</span></span>
            </RouterLink>
          </li>
        </ul>
      </section>
    </template>
  </main>
</template>

<style scoped>
.strip { list-style: none; margin: 0 calc(var(--space-md) * -1); padding: var(--space-2xs) var(--space-md) var(--space-xs); display: flex; gap: var(--space-md); overflow-x: auto; scrollbar-width: none; }
.strip::-webkit-scrollbar { display: none; }
.bubble-link { display: grid; justify-items: center; gap: var(--space-xs); width: 4.5rem; text-decoration: none; color: var(--color-text); }
.bubble-name { font-size: var(--text-xs); font-weight: 600; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.answers { flex: none; display: flex; gap: var(--space-xs); }
.answer { width: 2.75rem; height: 2.75rem; display: grid; place-items: center; border: 0; border-radius: 50%; cursor: pointer; background: transparent; transition: background-color var(--dur-micro); }
/* sem fundo parado; só um toque de fundo no hover/toque, pra mostrar que é botão */
.answer:hover, .answer:active { background: var(--color-surface-2); }
.answer--pass { color: var(--color-pass); }
.answer--like { color: var(--color-brand-2); }
.row-top { display: flex; justify-content: space-between; gap: var(--space-sm); }
.row-time { flex: none; color: var(--color-muted); font-size: var(--text-xs); }
.row-last { color: var(--color-muted); font-size: var(--text-sm); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.item--unread .row-last { color: var(--color-text); font-weight: 500; }
.typing { color: var(--color-brand-2); font-style: italic; }
.unread { flex: none; width: 10px; height: 10px; border-radius: 50%; background: var(--gradient-brand); }
</style>
