<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { CalendarPlus, Copy, Crown, History, Link2, LogOut, RefreshCw, SendHorizontal, Settings2, Shield, Sparkles, X } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import SectionTabs from '@/shared/components/SectionTabs.vue'
import Avatar from '@/shared/components/Avatar.vue'
import Slots from '@/shared/components/Slots.vue'
import StatusIndicator from '@/shared/components/StatusIndicator.vue'
import Sheet from '@/shared/components/Sheet.vue'
import { PARTY_TABS } from '@/app/nav'
import { GAMES, SIZE_LABEL, VIBES, gameById, rankRangeLabel, type GroupSize } from '@/domain/games'
import { timeAgo } from '@/domain/time'
import { GROUP_GOALS, ME, type UserId } from '@/domain/types'
import type { GroupDraft } from '@/services/groups.service'
import { nameOf, photoOf, presenceOf } from '@/services/users.service'
import { clock } from '@/services/local/simulator'
import { useGroup } from '@/stores/group'
import { useChat } from '@/stores/chat'
import { useFinduo } from '@/stores/finduo'
import { bounce, haptic } from '@/shared/lib/motion'
import { confirmAction, copyText, feedback, toast } from '@/shared/composables/feedback'

const g = useGroup()
const chat = useChat()
const store = useFinduo()
const router = useRouter()

/* ---------- abrir grupo ---------- */
function blankDraft(): GroupDraft {
  return {
    name: '', game: store.profile.games.find((x) => gameById(x.game))?.game ?? 'valorant', size: 3,
    vibe: store.profile.vibe, note: '', goal: 'Jogar casualmente', visibility: 'privado',
  }
}
const form = ref<GroupDraft>(blankDraft())
const sizes = computed<GroupSize[]>(() => gameById(form.value.game)?.sizes ?? [2])
const formGame = computed(() => gameById(form.value.game))
watch(sizes, (s) => { if (!s.includes(form.value.size)) form.value.size = s[0] })
watch(() => form.value.game, () => { form.value.rankMin = form.value.rankMax = undefined })
function open() {
  if (feedback(g.open(form.value), 'Grupo aberto! Chame seus matches pras vagas.')) tab.value = 'vagas'
}

/* ---------- com grupo ---------- */
const lobby = computed(() => g.group)
const lobbyGame = computed(() => (lobby.value ? gameById(lobby.value.game) : undefined))
const you = computed(() => ({ id: ME, tag: store.profile.tag || 'Você', photo: store.profile.photo }))
const seated = computed(() => [you.value, ...g.invitedCards.flatMap((c) => c!.members)])
const progress = computed(() => (lobby.value ? (g.seatsTaken / lobby.value.size) * 100 : 0))
const myRole = computed(() => (g.isLeader ? 'Líder' : lobby.value?.moderators.includes(ME) ? 'Moderador' : 'Membro'))
const roleOf = (id: UserId) => (lobby.value?.leaderId === id ? 'lider' : lobby.value?.moderators.includes(id) ? 'mod' : '')

const candidates = computed(() =>
  chat.matches
    .map((m) => store.cardById(m.peerId))
    .filter((c) => c && lobby.value && c.game === lobby.value.game && !lobby.value.invited.includes(c.id)),
)
function call(id: string, e: Event) {
  if (!feedback(g.invite(id))) return
  haptic(15)
  bounce((e.currentTarget as HTMLElement).closest('.item')?.querySelector('.avatar'), 1.2)
}
async function kick(cardId: string, name: string) {
  if (await confirmAction({ title: `Tirar ${name} do grupo?`, confirm: 'Tirar', danger: true })) feedback(g.uninvite(cardId), `${name} saiu do grupo.`)
}

type Tab = 'vagas' | 'chat' | 'gestao' | 'historico'
const tab = ref<Tab>('vagas')

/* chat do grupo */
const msg = ref('')
const log = ref<HTMLElement | null>(null)
async function scrollEnd() {
  await nextTick()
  log.value?.scrollTo({ top: log.value.scrollHeight, behavior: 'smooth' })
}
watch(() => lobby.value?.messages.length, scrollEnd)
watch(tab, (t) => { if (t === 'chat') scrollEnd() })
function send() {
  if (feedback(g.sendMessage(msg.value))) msg.value = ''
}

/* gestão do líder */
const editOpen = ref(false)
const edit = ref<GroupDraft>(blankDraft())
function openEdit() {
  const l = lobby.value!
  edit.value = { name: l.name, game: l.game, size: l.size, vibe: l.vibe, note: l.note, goal: l.goal, visibility: l.visibility, rankMin: l.rankMin, rankMax: l.rankMax }
  editOpen.value = true
}
function saveEdit() {
  if (feedback(g.update(edit.value), 'Grupo atualizado.')) editOpen.value = false
}
async function copyInvite() {
  toast((await copyText(g.inviteLink())) ? 'Link copiado. É de demonstração: só funciona quando o servidor existir.' : 'Não deu pra copiar. Selecione o link e copie.', 'info')
}
async function makeLeader(id: UserId) {
  if (await confirmAction({ title: `Passar a liderança pra ${nameOf(id)}?`, body: 'Você vira moderador e perde o painel do líder.', confirm: 'Passar liderança' })) feedback(g.transferLeadership(id), `${nameOf(id)} agora é o líder.`)
}
async function closeOrLeave() {
  const leader = g.isLeader
  const ok = await confirmAction(leader
    ? { title: 'Fechar o grupo?', body: 'Todo mundo sai e o chat do grupo some.', confirm: 'Fechar grupo', danger: true }
    : { title: 'Sair do grupo?', body: 'Você sai e o grupo continua com os outros.', confirm: 'Sair', danger: true })
  if (!ok) return
  g.close()
  toast(leader ? 'Grupo fechado.' : 'Você saiu do grupo.')
}
const otherMembers = computed(() => g.memberIds.filter((id) => id !== ME))
</script>

<template>
  <AppHeader :title="lobby ? lobby.name : 'Meu grupo'" />
  <SectionTabs label="Seção de partidas" :items="PARTY_TABS" />

  <main class="page">
    <!-- sem grupo: abrir um -->
    <form v-if="!lobby" class="form" @submit.prevent="open">
      <div class="intro">
        <h2>Abra um grupo</h2>
        <p class="muted">Escolha o jogo, o tamanho e o objetivo. Depois chame seus matches pras vagas.</p>
      </div>
      <label class="field"><span>Nome do grupo</span><input v-model="form.name" class="input" maxlength="40" placeholder="Ex.: Squad da madrugada" /></label>
      <label class="field">
        <span>Jogo</span>
        <select v-model="form.game" class="input"><option v-for="x in GAMES" :key="x.id" :value="x.id">{{ x.name }}</option></select>
      </label>
      <fieldset>
        <legend class="label">Tamanho</legend>
        <div class="chips"><button v-for="s in sizes" :key="s" type="button" class="chip" :aria-pressed="form.size === s" @click="form.size = s">{{ SIZE_LABEL[s] }} · {{ s }}</button></div>
      </fieldset>
      <fieldset>
        <legend class="label">Objetivo</legend>
        <div class="chips"><button v-for="o in GROUP_GOALS" :key="o" type="button" class="chip" :aria-pressed="form.goal === o" @click="form.goal = o">{{ o }}</button></div>
      </fieldset>
      <fieldset>
        <legend class="label">Clima</legend>
        <div class="chips"><button v-for="v in VIBES" :key="v" type="button" class="chip" :aria-pressed="form.vibe === v" @click="form.vibe = v">{{ v }}</button></div>
      </fieldset>
      <div class="pair">
        <label class="field"><span>Elo mínimo</span>
          <select v-model="form.rankMin" class="input"><option :value="undefined">Sem mínimo</option><option v-for="r in formGame?.ranks ?? []" :key="r" :value="r">{{ r }}</option></select>
        </label>
        <label class="field"><span>Elo máximo</span>
          <select v-model="form.rankMax" class="input"><option :value="undefined">Sem máximo</option><option v-for="r in formGame?.ranks ?? []" :key="r" :value="r">{{ r }}</option></select>
        </label>
      </div>
      <fieldset>
        <legend class="label">Quem vê</legend>
        <div class="seg">
          <button type="button" :aria-pressed="form.visibility === 'privado'" @click="form.visibility = 'privado'">Privado (convite)</button>
          <button type="button" :aria-pressed="form.visibility === 'publico'" @click="form.visibility = 'publico'">Público (pedidos)</button>
        </div>
      </fieldset>
      <label class="field"><span>Recado (opcional)</span><textarea v-model="form.note" class="input" maxlength="160" placeholder="Ex.: ranqueada hoje às 21h, call no Discord" /></label>
      <button class="btn btn--lg btn--block" type="submit">Abrir grupo</button>
    </form>

    <!-- com grupo -->
    <template v-else>
      <section class="lobby" aria-labelledby="lobby-title">
        <div class="lobby-head">
          <p class="lobby-game">{{ lobbyGame?.name }} · {{ lobby.vibe }} · {{ lobby.goal }}</p>
          <h2 id="lobby-title" class="lobby-title">{{ SIZE_LABEL[lobby.size] }}</h2>
          <p class="row-wrap small">
            <span class="role-badge"><Crown v-if="g.isLeader" :size="13" aria-hidden="true" /><Shield v-else :size="13" aria-hidden="true" /> Você é {{ myRole.toLowerCase() }}</span>
            <span class="tag">{{ lobby.visibility === 'privado' ? 'Privado' : 'Público' }}</span>
            <span class="tag">{{ rankRangeLabel(lobby.rankMin, lobby.rankMax) }}</span>
          </p>
        </div>
        <Slots :size="lobby.size" :members="seated" :px="52" />
        <div class="progress" role="progressbar" :aria-valuenow="g.seatsTaken" :aria-valuemax="lobby.size" aria-label="Vagas preenchidas"><span :style="{ width: `${progress}%` }" /></div>
        <p class="lobby-free">
          <template v-if="g.free > 0">Faltam {{ g.free }} {{ g.free === 1 ? 'vaga' : 'vagas' }}</template>
          <template v-else>Grupo fechado. Bora jogar!</template>
        </p>
        <p v-if="lobby.note" class="lobby-note">{{ lobby.note }}</p>
        <RouterLink to="/partidas/nova?grupo=1" class="btn btn--ghost btn--sm schedule"><CalendarPlus :size="16" aria-hidden="true" /> Agendar partida com o grupo</RouterLink>
      </section>

      <div class="seg" role="tablist" aria-label="Seções do grupo">
        <button type="button" role="tab" :aria-selected="tab === 'vagas'" :aria-pressed="tab === 'vagas'" @click="tab = 'vagas'">Vagas</button>
        <button type="button" role="tab" :aria-selected="tab === 'chat'" :aria-pressed="tab === 'chat'" @click="tab = 'chat'">Chat<span v-if="lobby.messages.length" class="dot" /></button>
        <button v-if="g.canManage" type="button" role="tab" :aria-selected="tab === 'gestao'" :aria-pressed="tab === 'gestao'" @click="tab = 'gestao'">Gestão</button>
        <button type="button" role="tab" :aria-selected="tab === 'historico'" :aria-pressed="tab === 'historico'" @click="tab = 'historico'">Histórico</button>
      </div>

      <!-- vagas -->
      <template v-if="tab === 'vagas'">
        <section class="section" aria-labelledby="in-title">
          <h3 id="in-title" class="section-title">No grupo</h3>
          <ul class="item-list">
            <li class="item">
              <Avatar :name="you.tag" :photo="you.photo" :size="44" />
              <span class="item-main"><span class="item-title">Você <Crown v-if="roleOf(ME) === 'lider'" :size="14" class="crown" aria-label="Líder" /></span><span class="item-meta">{{ myRole }}</span></span>
            </li>
            <template v-for="c in g.invitedCards" :key="c!.id">
              <li v-for="m in c!.members" :key="m.id" class="item">
                <RouterLink :to="`/jogador/${m.id}`" class="ava"><Avatar :name="m.tag" :photo="m.photo" :size="44" /><StatusIndicator :status="presenceOf(m.id)" class="ava-st" /></RouterLink>
                <span class="item-main">
                  <span class="item-title">{{ m.tag }} <Crown v-if="roleOf(m.id) === 'lider'" :size="14" class="crown" aria-label="Líder" /><Shield v-else-if="roleOf(m.id) === 'mod'" :size="13" class="mod" aria-label="Moderador" /></span>
                  <span class="item-meta">{{ m.rank }} · {{ m.role }}<template v-if="c!.members.length > 1"> · {{ c!.name }}</template></span>
                </span>
                <button v-if="g.canManage && m.id === c!.members[0].id && roleOf(m.id) !== 'lider'" class="btn btn--ghost btn--sm" @click="kick(c!.id, c!.name)">Tirar</button>
              </li>
            </template>
          </ul>
        </section>

        <section v-if="g.free > 0 && g.canManage" class="section" aria-labelledby="req-title">
          <div class="section-head">
            <h3 id="req-title" class="section-title">Pedidos pra entrar</h3>
            <span v-if="g.requests.length" class="count-badge">{{ g.requests.length }}</span>
          </div>
          <p v-if="!g.requests.length" class="muted small">Ninguém pediu pra entrar ainda.</p>
          <template v-else>
            <p class="muted xsmall hint-row"><Sparkles :size="13" aria-hidden="true" /> Quem é Plus aparece primeiro. Pedidos de demonstração.</p>
            <ul class="item-list">
              <li v-for="c in g.requests.slice(0, 6)" :key="c.id" class="item" :class="{ 'row--plus': c.plus }">
                <Avatar :name="c.name" :photo="c.members[0]?.photo" :size="44" />
                <span class="item-main">
                  <span class="item-title">{{ c.name }} <span v-if="c.plus" class="plus-tag"><Sparkles :size="11" aria-hidden="true" /> Plus</span></span>
                  <span class="item-meta">{{ c.rank }} · {{ c.roles.join(', ') }}<template v-if="!c.fitsRank"> · fora do elo</template></span>
                </span>
                <button class="icon-btn" :aria-label="`Recusar ${c.name}`" @click="g.declineRequest(c.id)"><X :size="18" aria-hidden="true" /></button>
                <button class="btn btn--sm" :disabled="!g.fits(c.id)" @click="call(c.id, $event)">{{ g.fits(c.id) ? 'Aceitar' : 'Não cabe' }}</button>
              </li>
            </ul>
          </template>
        </section>

        <section v-if="g.canManage" class="section" aria-labelledby="cand-title">
          <h3 id="cand-title" class="section-title">Seus matches em {{ lobbyGame?.name }}</h3>
          <p v-if="!candidates.length" class="muted small">Nenhum match livre nesse jogo. <RouterLink :to="{ path: '/', query: { jogo: lobby.game } }" class="link-btn">Procurar agora</RouterLink></p>
          <ul v-else class="item-list">
            <li v-for="c in candidates" :key="c!.id" class="item">
              <Avatar :name="c!.name" :photo="c!.members[0]?.photo" :size="44" />
              <span class="item-main"><span class="item-title">{{ c!.name }}</span><span class="item-meta">{{ c!.rank }} · {{ c!.members.length > 1 ? `${c!.members.length} jogadores` : c!.roles.join(', ') }}</span></span>
              <button class="btn btn--sm" :disabled="!g.fits(c!.id)" @click="call(c!.id, $event)">{{ g.fits(c!.id) ? 'Chamar' : 'Não cabe' }}</button>
            </li>
          </ul>
        </section>
      </template>

      <!-- chat -->
      <section v-else-if="tab === 'chat'" class="group-chat" aria-label="Chat do grupo">
        <ol ref="log" class="gc-log" aria-live="polite">
          <li v-if="!lobby.messages.length" class="muted small gc-empty">Combinem horário e quem joga de quê. {{ otherMembers.length ? '' : 'Chame alguém pro grupo pra conversar.' }}</li>
          <li v-for="m in lobby.messages" :key="m.id" class="gc-msg" :class="{ 'gc-msg--me': m.from === ME }">
            <Avatar v-if="m.from !== ME" :name="nameOf(m.from)" :photo="photoOf(m.from)" :size="28" />
            <span class="gc-bubble">
              <span v-if="m.from !== ME" class="gc-from">{{ nameOf(m.from) }}</span>
              {{ m.text }}
              <span class="gc-time">{{ timeAgo(m.at, clock.coarse) }}<template v-if="m.simulated"> · simulação</template></span>
            </span>
          </li>
        </ol>
        <form class="gc-composer" @submit.prevent="send">
          <label class="visually-hidden" for="gmsg">Mensagem pro grupo</label>
          <input id="gmsg" v-model="msg" class="input" maxlength="500" placeholder="Mensagem pro grupo" autocomplete="off" />
          <button class="btn btn--icon" type="submit" :disabled="!msg.trim()" aria-label="Enviar"><SendHorizontal :size="18" aria-hidden="true" /></button>
        </form>
        <p v-if="!chat.simulations" class="hint">Respostas simuladas desligadas: ninguém do grupo vai responder.</p>
      </section>

      <!-- gestão -->
      <section v-else-if="tab === 'gestao' && g.canManage" class="stack" aria-label="Gestão do grupo">
        <div class="panel">
          <h3 class="section-title"><Link2 :size="14" aria-hidden="true" /> Convite por link</h3>
          <p class="invite-link">{{ g.inviteLink() }}</p>
          <p class="hint">Link de demonstração: ele só vai funcionar quando o servidor existir.</p>
          <div class="row-wrap">
            <button class="btn btn--sm" @click="copyInvite"><Copy :size="15" aria-hidden="true" /> Copiar</button>
            <button class="btn btn--ghost btn--sm" @click="g.regenerateInvite(); toast('Link novo gerado. O antigo deixa de valer.')"><RefreshCw :size="15" aria-hidden="true" /> Gerar outro</button>
          </div>
        </div>
        <button class="btn btn--ghost btn--block" @click="openEdit"><Settings2 :size="16" aria-hidden="true" /> Editar grupo</button>
        <div v-if="g.isLeader" class="panel">
          <h3 class="section-title">Moderadores e liderança</h3>
          <p v-if="!otherMembers.length" class="muted small">Chame alguém pro grupo pra escolher moderadores.</p>
          <ul v-else class="item-list">
            <li v-for="id in otherMembers" :key="id" class="item">
              <Avatar :name="nameOf(id)" :photo="photoOf(id)" :size="36" />
              <span class="item-main"><span class="item-title">{{ nameOf(id) }}</span><span class="item-meta">{{ roleOf(id) === 'mod' ? 'Moderador' : 'Membro' }}</span></span>
              <button class="btn btn--ghost btn--sm" @click="feedback(g.toggleModerator(id), roleOf(id) === 'mod' ? `${nameOf(id)} virou moderador.` : `${nameOf(id)} voltou a ser membro.`)">{{ roleOf(id) === 'mod' ? 'Tirar mod' : 'Tornar mod' }}</button>
              <button class="icon-btn" :aria-label="`Passar liderança pra ${nameOf(id)}`" @click="makeLeader(id)"><Crown :size="17" aria-hidden="true" /></button>
            </li>
          </ul>
        </div>
      </section>

      <!-- histórico -->
      <section v-else class="section" aria-labelledby="hist-title">
        <h3 id="hist-title" class="section-title"><History :size="14" aria-hidden="true" /> Histórico de membros</h3>
        <ul class="item-list">
          <li v-for="(e, i) in lobby.history" :key="i" class="item">
            <span class="item-main"><span class="small">{{ e.text }}</span><span class="item-meta xsmall">{{ timeAgo(e.at, clock.coarse) }}</span></span>
          </li>
        </ul>
      </section>

      <button class="btn btn--danger btn--block" @click="closeOrLeave"><LogOut :size="16" aria-hidden="true" /> {{ g.isLeader ? 'Fechar grupo' : 'Sair do grupo' }}</button>
    </template>
  </main>

  <Sheet :open="editOpen" title="Editar grupo" @close="editOpen = false">
    <div class="form">
      <label class="field"><span>Nome</span><input v-model="edit.name" class="input" maxlength="40" /></label>
      <fieldset>
        <legend class="label">Tamanho</legend>
        <div class="chips"><button v-for="s in lobbyGame?.sizes ?? []" :key="s" type="button" class="chip" :aria-pressed="edit.size === s" @click="edit.size = s">{{ SIZE_LABEL[s] }} · {{ s }}</button></div>
      </fieldset>
      <fieldset>
        <legend class="label">Objetivo</legend>
        <div class="chips"><button v-for="o in GROUP_GOALS" :key="o" type="button" class="chip" :aria-pressed="edit.goal === o" @click="edit.goal = o">{{ o }}</button></div>
      </fieldset>
      <div class="pair">
        <label class="field"><span>Elo mínimo</span><select v-model="edit.rankMin" class="input"><option :value="undefined">Sem mínimo</option><option v-for="r in lobbyGame?.ranks ?? []" :key="r" :value="r">{{ r }}</option></select></label>
        <label class="field"><span>Elo máximo</span><select v-model="edit.rankMax" class="input"><option :value="undefined">Sem máximo</option><option v-for="r in lobbyGame?.ranks ?? []" :key="r" :value="r">{{ r }}</option></select></label>
      </div>
      <fieldset>
        <legend class="label">Quem vê</legend>
        <div class="seg">
          <button type="button" :aria-pressed="edit.visibility === 'privado'" @click="edit.visibility = 'privado'">Privado</button>
          <button type="button" :aria-pressed="edit.visibility === 'publico'" @click="edit.visibility = 'publico'">Público</button>
        </div>
      </fieldset>
      <label class="field"><span>Recado</span><textarea v-model="edit.note" class="input" maxlength="160" /></label>
      <button class="btn btn--lg btn--block" @click="saveEdit">Salvar</button>
    </div>
  </Sheet>
</template>

<style scoped>
.intro { display: grid; gap: var(--space-2xs); }
.lobby {
  display: grid; gap: var(--space-md); padding: var(--space-lg); border-radius: var(--radius-xl);
  background:
    radial-gradient(120% 100% at 100% 0%, color-mix(in srgb, var(--color-brand-2) 22%, transparent), transparent 60%),
    radial-gradient(100% 100% at 0% 100%, color-mix(in srgb, var(--color-brand) 22%, transparent), transparent 60%),
    var(--color-surface);
  border: 1px solid var(--color-line);
}
.lobby-head { display: grid; gap: var(--space-2xs); }
.lobby-title { font-size: var(--text-3xl); font-weight: 800; letter-spacing: -0.03em; }
.lobby-game { color: var(--color-text-2); font-size: var(--text-sm); font-weight: 500; }
.role-badge { display: inline-flex; align-items: center; gap: 4px; font-weight: 700; color: #fcd34d; }
.progress { height: 6px; border-radius: var(--radius-full); background: rgb(255 255 255 / 0.1); overflow: hidden; }
.progress span { display: block; height: 100%; background: var(--gradient-brand); border-radius: inherit; transition: width var(--dur-short) var(--ease-out); }
.lobby-free { font-weight: 600; }
.lobby-note { color: var(--color-text-2); font-size: var(--text-sm); padding: var(--space-sm) var(--space-md); border-radius: var(--radius-md); background: rgb(0 0 0 / 0.25); }
.schedule { justify-self: start; }
.seg .dot { display: inline-block; width: 6px; height: 6px; margin-left: 5px; border-radius: 50%; background: var(--color-brand-2); vertical-align: 2px; }
.ava { position: relative; flex: none; display: block; border-radius: 50%; }
.ava-st { position: absolute; right: 0; bottom: 0; }
.crown { color: var(--color-undo); }
.mod { color: var(--color-brand-2); }
.row--plus { border-radius: var(--radius-md); background: color-mix(in srgb, var(--color-brand) 12%, transparent); padding-inline: var(--space-xs); }
.hint-row { display: flex; align-items: center; gap: 4px; }
.group-chat { display: grid; gap: var(--space-sm); }
.gc-log { list-style: none; margin: 0; padding: var(--space-sm); display: flex; flex-direction: column; gap: var(--space-xs); max-height: 50dvh; overflow-y: auto; border-radius: var(--radius-lg); background: var(--color-surface); }
.gc-empty { text-align: center; padding: var(--space-lg) 0; }
.gc-msg { display: flex; align-items: flex-end; gap: 6px; max-width: 85%; }
.gc-msg--me { align-self: flex-end; }
.gc-bubble { display: grid; gap: 2px; padding: var(--space-xs) var(--space-sm); border-radius: var(--radius-lg); background: var(--color-surface-2); overflow-wrap: anywhere; font-size: var(--text-sm); }
.gc-msg--me .gc-bubble { background: var(--gradient-brand); color: var(--color-on-brand); }
.gc-from { font-size: var(--text-xs); font-weight: 700; color: var(--color-brand-2); }
.gc-time { font-size: 0.6875rem; color: var(--color-muted); }
.gc-msg--me .gc-time { color: rgb(255 255 255 / 0.7); }
.gc-composer { display: flex; gap: var(--space-xs); }
.invite-link { font-family: ui-monospace, monospace; font-size: var(--text-sm); padding: var(--space-xs) var(--space-sm); border-radius: var(--radius-sm); background: var(--color-surface-2); overflow-wrap: anywhere; }
</style>
