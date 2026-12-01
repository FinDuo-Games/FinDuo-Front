<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Avatar from '@/shared/components/Avatar.vue'
import Slots from '@/shared/components/Slots.vue'
import { GAMES, SIZE_LABEL, VIBES, gameById, type GroupSize, type Vibe } from '@/domain/games'
import { useFinduo } from '@/stores/finduo'
import { bounce, haptic } from '@/shared/lib/motion'

const store = useFinduo()

/* formulário de abrir grupo */
const form = ref({
  game: store.profile.games.find((g) => gameById(g.game))?.game ?? 'valorant',
  size: 3 as GroupSize,
  vibe: store.profile.vibe as Vibe,
  note: '',
})
const sizes = computed<GroupSize[]>(() => gameById(form.value.game)?.sizes ?? [2])
watch(sizes, (s) => { if (!s.includes(form.value.size)) form.value.size = s[0] })

function open() { store.openLobby({ ...form.value, note: form.value.note.trim() }) }

const lobby = computed(() => store.lobby)
const lobbyGame = computed(() => (lobby.value ? gameById(lobby.value.game) : undefined))
const you = computed(() => ({ id: 'me', tag: store.profile.tag || 'Você', photo: store.profile.photo }))
const seated = computed(() => {
  if (!lobby.value) return []
  const others = lobby.value.invited.flatMap((id) => store.cardById(id)?.members ?? [])
  return [you.value, ...others]
})
const free = computed(() => (lobby.value ? lobby.value.size - store.seatsTaken : 0))
const progress = computed(() => (lobby.value ? (store.seatsTaken / lobby.value.size) * 100 : 0))

const invitedCards = computed(() => lobby.value?.invited.map((id) => store.cardById(id)!).filter(Boolean) ?? [])
const candidates = computed(() =>
  store.matches
    .map((m) => store.cardById(m.cardId)!)
    .filter((c) => c && lobby.value && c.game === lobby.value.game && !lobby.value.invited.includes(c.id)),
)
const fits = (id: string) => store.seatsTaken + store.seatsOf(id) <= (lobby.value?.size ?? 0)

const confirmClose = ref(false)
function close() { store.closeLobby(); confirmClose.value = false }
</script>

<template>
  <header class="topbar">
    <h1>Meu grupo</h1>
  </header>

  <main class="page">
    <!-- sem grupo: abrir um -->
    <form v-if="!lobby" class="create" @submit.prevent="open">
      <div class="intro">
        <h2>Abra um grupo</h2>
        <p class="muted">Escolha o jogo e o tamanho. Depois chame seus matches pras vagas.</p>
      </div>

      <label class="field">
        <span>Jogo</span>
        <select v-model="form.game" class="input">
          <option v-for="g in GAMES" :key="g.id" :value="g.id">{{ g.name }}</option>
        </select>
      </label>

      <fieldset class="field">
        <legend class="label">Tamanho</legend>
        <div class="chips">
          <button
            v-for="s in sizes" :key="s" type="button" class="chip"
            :aria-pressed="form.size === s" @click="form.size = s"
          >{{ SIZE_LABEL[s] }} · {{ s }}</button>
        </div>
      </fieldset>

      <fieldset class="field">
        <legend class="label">Clima</legend>
        <div class="chips">
          <button
            v-for="v in VIBES" :key="v" type="button" class="chip"
            :aria-pressed="form.vibe === v" @click="form.vibe = v"
          >{{ v }}</button>
        </div>
      </fieldset>

      <label class="field">
        <span>Recado (opcional)</span>
        <textarea v-model="form.note" class="input" maxlength="160" placeholder="Ex.: ranqueada hoje às 21h, call no Discord" />
      </label>

      <button class="btn btn--lg btn--block" type="submit">Abrir grupo</button>
    </form>

    <!-- com grupo -->
    <template v-else>
      <section class="lobby" aria-labelledby="lobby-title">
        <div class="lobby-head">
          <p class="lobby-game">{{ lobbyGame?.name }} · {{ lobby.vibe }}</p>
          <h2 id="lobby-title" class="lobby-title">{{ SIZE_LABEL[lobby.size] }}</h2>
        </div>
        <Slots :size="lobby.size" :members="seated" :px="52" />
        <div class="progress" role="progressbar" :aria-valuenow="store.seatsTaken" :aria-valuemax="lobby.size" aria-label="Vagas preenchidas">
          <span :style="{ width: `${progress}%` }" />
        </div>
        <p class="lobby-free">
          <template v-if="free > 0">Faltam {{ free }} {{ free === 1 ? 'vaga' : 'vagas' }}</template>
          <template v-else>Grupo fechado. Bora jogar!</template>
        </p>
        <p v-if="lobby.note" class="lobby-note">{{ lobby.note }}</p>
      </section>

      <section v-if="invitedCards.length" aria-labelledby="in-title" class="block">
        <h3 id="in-title" class="section-title">No grupo</h3>
        <ul class="list">
          <li v-for="c in invitedCards" :key="c.id" class="row">
            <Avatar :name="c.name" :photo="c.members[0]?.photo" :size="48" />
            <span class="row-main">
              <span class="row-name">{{ c.name }}</span>
              <span class="row-meta">{{ c.members.length > 1 ? `${c.members.length} jogadores` : c.roles.join(', ') }}</span>
            </span>
            <button class="btn btn--ghost btn--sm" @click="store.uninvite(c.id)">Tirar</button>
          </li>
        </ul>
      </section>

      <section aria-labelledby="cand-title" class="block">
        <h3 id="cand-title" class="section-title">Seus matches em {{ lobbyGame?.name }}</h3>
        <p v-if="!candidates.length" class="muted empty">
          Nenhum match livre nesse jogo ainda.
          <RouterLink :to="{ path: '/', query: { jogo: lobby.game } }">Procurar agora</RouterLink>
        </p>
        <ul v-else class="list">
          <li v-for="c in candidates" :key="c.id" class="row">
            <Avatar :name="c.name" :photo="c.members[0]?.photo" :size="48" />
            <span class="row-main">
              <span class="row-name">{{ c.name }}</span>
              <span class="row-meta">{{ c.rank }} · {{ c.members.length > 1 ? `${c.members.length} jogadores` : c.roles.join(', ') }}</span>
            </span>
            <button class="btn btn--sm" :disabled="!fits(c.id)" @click="store.invite(c.id) && (haptic(15), bounce(($event.currentTarget as HTMLElement).closest('.row')?.querySelector('.avatar'), 1.2))">
              {{ fits(c.id) ? 'Chamar' : 'Não cabe' }}
            </button>
          </li>
        </ul>
      </section>

      <div class="close">
        <button v-if="!confirmClose" class="btn btn--danger btn--block" @click="confirmClose = true">Fechar grupo</button>
        <div v-else class="confirm">
          <p>Fechar e soltar todo mundo?</p>
          <div class="confirm-actions">
            <button class="btn btn--ghost btn--sm" @click="confirmClose = false">Cancelar</button>
            <button class="btn btn--danger btn--sm" @click="close">Fechar</button>
          </div>
        </div>
      </div>
    </template>
  </main>
</template>

<style scoped>
.create { display: grid; gap: var(--space-lg); }
.intro { display: grid; gap: var(--space-2xs); }
fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
legend { padding: 0; margin-bottom: var(--space-xs); }

.lobby {
  display: grid; gap: var(--space-md);
  padding: var(--space-lg);
  border-radius: var(--radius-xl);
  background:
    radial-gradient(120% 100% at 100% 0%, color-mix(in srgb, var(--color-brand-2) 22%, transparent), transparent 60%),
    radial-gradient(100% 100% at 0% 100%, color-mix(in srgb, var(--color-brand) 22%, transparent), transparent 60%),
    var(--color-surface);
  border: 1px solid var(--color-line);
}
.lobby-head { display: grid; gap: var(--space-3xs); }
.lobby-title { font-size: var(--text-3xl); font-weight: 800; letter-spacing: -0.03em; }
.lobby-game { color: var(--color-text-2); font-size: var(--text-sm); font-weight: 500; }
.progress { height: 6px; border-radius: var(--radius-full); background: rgb(255 255 255 / 0.1); overflow: hidden; }
.progress span { display: block; height: 100%; background: var(--gradient-brand); border-radius: inherit; transition: width var(--dur-short) var(--ease-out); }
.lobby-free { font-weight: 600; }
.lobby-note { color: var(--color-text-2); font-size: var(--text-sm); padding: var(--space-sm) var(--space-md); border-radius: var(--radius-md); background: rgb(0 0 0 / 0.25); }

.block { display: grid; gap: var(--space-xs); }
.empty { font-size: var(--text-sm); }
.empty a { color: var(--color-brand-2); font-weight: 500; }
.list { list-style: none; margin: 0; padding: 0; }
.row { display: flex; align-items: center; gap: var(--space-sm); padding: var(--space-xs) 0; }
.row-main { flex: 1; min-width: 0; display: grid; }
.row-name { font-weight: 600; overflow-wrap: anywhere; }
.row-meta { color: var(--color-muted); font-size: var(--text-sm); }

.close { padding-top: var(--space-sm); }
.confirm { display: grid; gap: var(--space-sm); padding: var(--space-md); border-radius: var(--radius-lg); background: var(--color-surface); }
.confirm-actions { display: flex; justify-content: flex-end; gap: var(--space-xs); }
</style>
