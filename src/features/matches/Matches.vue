<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { HeartHandshake } from 'lucide-vue-next'
import Avatar from '@/shared/components/Avatar.vue'
import { SIZE_LABEL, gameById } from '@/domain/games'
import { useFinduo } from '@/stores/finduo'
import { cascade } from '@/shared/lib/motion'

const store = useFinduo()

const rows = computed(() =>
  store.matches
    .map((m) => {
      const card = store.cardById(m.cardId)
      if (!card) return null
      const last = m.messages[m.messages.length - 1]
      const talked = m.messages.some((x) => x.from === 'me')
      return { m, card, last, talked, game: gameById(card.game) }
    })
    .filter((r): r is NonNullable<typeof r> => r !== null),
)
const fresh = computed(() => rows.value.filter((r) => !r.talked))
const talking = computed(() => rows.value.filter((r) => r.talked))

const main = ref<HTMLElement | null>(null)
onMounted(() => { if (main.value) cascade(main.value.querySelectorAll('.bubble-link, .row, .state > *')) })

const timeFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
</script>

<template>
  <header class="topbar">
    <h1>Matches</h1>
  </header>

  <main ref="main" class="page">
    <div v-if="!rows.length" class="state">
      <span class="state-icon"><HeartHandshake :size="28" aria-hidden="true" /></span>
      <h2>Nenhum match ainda</h2>
      <p>Quando alguém que você curtiu também curtir você, aparece aqui.</p>
      <RouterLink to="/" class="btn">Descobrir jogadores</RouterLink>
    </div>

    <template v-else>
      <section v-if="fresh.length" aria-labelledby="new-title" class="block">
        <h2 id="new-title" class="section-title">Novos matches</h2>
        <ul class="strip">
          <li v-for="r in fresh" :key="r.card.id">
            <RouterLink :to="`/matches/${r.card.id}`" class="bubble-link">
              <Avatar :name="r.card.name" :photo="r.card.members[0]?.photo" :size="72" :ring="r.m.unread > 0" />
              <span class="bubble-name">{{ r.card.name }}</span>
            </RouterLink>
          </li>
        </ul>
      </section>

      <section aria-labelledby="msg-title" class="block">
        <h2 id="msg-title" class="section-title">Mensagens</h2>
        <p v-if="!talking.length" class="muted hint">Puxe assunto com um dos seus matches novos.</p>
        <ul v-else class="list">
          <li v-for="r in talking" :key="r.card.id">
            <RouterLink :to="`/matches/${r.card.id}`" class="row" :class="{ 'row--unread': r.m.unread > 0 }">
              <Avatar :name="r.card.name" :photo="r.card.members[0]?.photo" :size="56" />
              <span class="row-main">
                <span class="row-top">
                  <span class="row-name">{{ r.card.name }}</span>
                  <time class="row-time" :datetime="new Date(r.last.at).toISOString()">{{ timeFmt.format(r.last.at) }}</time>
                </span>
                <span class="row-meta">{{ r.game?.name }} · {{ r.card.kind === 'group' ? `Grupo de ${SIZE_LABEL[r.card.size].toLowerCase()}` : r.card.rank }}</span>
                <span class="row-last">
                  <template v-if="r.last.from === 'me'">Você: </template>{{ r.last.text }}
                </span>
              </span>
              <span v-if="r.m.unread" class="unread" aria-label="Nova mensagem" />
            </RouterLink>
          </li>
        </ul>
      </section>
    </template>
  </main>
</template>

<style scoped>
.block { display: grid; gap: var(--space-sm); }
.strip { list-style: none; margin: 0 calc(var(--space-md) * -1); padding: var(--space-2xs) var(--space-md) var(--space-xs); display: flex; gap: var(--space-md); overflow-x: auto; scrollbar-width: none; }
.strip::-webkit-scrollbar { display: none; }
.bubble-link { display: grid; justify-items: center; gap: var(--space-xs); width: 4.5rem; text-decoration: none; color: var(--color-text); }
.bubble-name { font-size: var(--text-xs); font-weight: 600; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hint { font-size: var(--text-sm); }

.list { list-style: none; margin: 0 calc(var(--space-md) * -1); padding: 0; }
.row {
  display: flex; align-items: center; gap: var(--space-sm);
  padding: var(--space-sm) var(--space-md);
  color: var(--color-text);
  text-decoration: none;
  transition: background-color var(--dur-micro);
}
.row:hover { background: var(--color-surface); }
.row:focus-visible { outline-offset: -2px; }
.row-main { flex: 1; min-width: 0; display: grid; gap: 1px; }
.row-top { display: flex; justify-content: space-between; gap: var(--space-sm); }
.row-name { font-weight: 600; overflow-wrap: anywhere; }
.row-time { color: var(--color-muted); font-size: var(--text-xs); font-variant-numeric: tabular-nums; }
.row-meta { color: var(--color-muted); font-size: var(--text-xs); }
.row-last { color: var(--color-muted); font-size: var(--text-sm); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.row--unread .row-last { color: var(--color-text); font-weight: 500; }
.unread { flex: none; width: 10px; height: 10px; border-radius: 50%; background: var(--gradient-brand); }
</style>
