<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CalendarPlus, Check, Flag, Gamepad2, Lock, LogOut, MoreHorizontal, Pencil, Plus, SearchX, Send, Swords, Trash2, UserPlus, Users, X } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import Avatar from '@/shared/components/Avatar.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import GameBadge from '@/shared/components/GameBadge.vue'
import LoadingSkeleton from '@/shared/components/LoadingSkeleton.vue'
import MediaImg from '@/shared/components/MediaImg.vue'
import PartyCard from '@/shared/components/PartyCard.vue'
import PickUserSheet from '@/shared/components/PickUserSheet.vue'
import PostCard from '@/shared/components/PostCard.vue'
import PostComposer from '@/shared/components/PostComposer.vue'
import ReportSheet from '@/shared/components/ReportSheet.vue'
import Sheet from '@/shared/components/Sheet.vue'
import StatusIndicator from '@/shared/components/StatusIndicator.vue'
import { GAMES, gameLabel } from '@/domain/games'
import { dayLabel, isoDate } from '@/domain/time'
import { ME, type CommunityEvent, type Post, type ReportTarget, type UserId } from '@/domain/types'
import { roleOf } from '@/services/communities.service'
import { clock } from '@/services/local/simulator'
import { isMatched, nameOf, photoOf, presenceOf, usersService } from '@/services/users.service'
import { useCommunities, useFeed } from '@/stores/social'
import { usePartiesStore } from '@/stores/parties'
import { confirmAction, feedback, simulatedLoad } from '@/shared/composables/feedback'

type Tab = 'posts' | 'eventos' | 'partidas' | 'membros' | 'admin'

const props = defineProps<{ id: string }>()
const route = useRoute()
const router = useRouter()
const communities = useCommunities()
const feed = useFeed()
const parties = usePartiesStore()
const load = simulatedLoad()

const c = computed(() => communities.get(props.id))
const role = computed(() => (c.value ? roleOf(c.value, ME) : null))
const isMember = computed(() => !!role.value)
const isOwner = computed(() => role.value === 'dono')
const isAdmin = computed(() => role.value === 'dono' || role.value === 'admin')
const isStaff = computed(() => isAdmin.value || role.value === 'moderador')
const requested = computed(() => !!c.value?.requests.includes(ME))
const invited = computed(() => !!c.value?.invites.includes(ME))
const locked = computed(() => !!c.value && c.value.visibility === 'privada' && !isMember.value)
const memberCount = computed(() => c.value?.members.length ?? 0)

const tabs = computed<{ id: Tab; label: string }[]>(() => [
  { id: 'posts', label: 'Posts' },
  { id: 'eventos', label: 'Eventos' },
  { id: 'partidas', label: 'Partidas' },
  { id: 'membros', label: 'Membros' },
  ...(isStaff.value ? [{ id: 'admin' as Tab, label: 'Gestão' }] : []),
])
const tab = computed<Tab>(() => (tabs.value.some((t) => t.id === route.query.aba) ? (route.query.aba as Tab) : 'posts'))
const setTab = (t: Tab) => router.replace({ query: { ...route.query, aba: t === 'posts' ? undefined : t } })

/* ---------- entrar, sair, convites ---------- */

function join() {
  const r = communities.join(props.id)
  if (!feedback(r)) return
  feedback(r, r.value === 'entrou' ? 'Você entrou!' : 'Pedido enviado. O dono responde em instantes (simulação).')
}
async function leave() {
  if (!c.value) return
  if (!(await confirmAction({ title: `Sair de ${c.value.name}?`, body: 'Você pode voltar depois, se a comunidade for pública ou te aceitarem de novo.', confirm: 'Sair' }))) return
  feedback(communities.leave(props.id), 'Você saiu da comunidade.')
}
async function removeCommunity() {
  if (!c.value) return
  if (!(await confirmAction({ title: `Excluir ${c.value.name}?`, body: 'Os eventos somem. Posts e partidas continuam, mas sem a comunidade. Não dá pra desfazer.', confirm: 'Excluir', danger: true }))) return
  if (feedback(communities.remove(props.id), 'Comunidade excluída.')) router.push('/comunidades')
}

const inviteOpen = ref(false)
const candidates = computed<UserId[]>(() => {
  const members = c.value?.members ?? []
  return usersService
    .all()
    .map((u) => u.id)
    .filter((id) => !members.includes(id))
    .sort((a, b) => Number(isMatched(b)) - Number(isMatched(a)))
})
const inviteBlocked = (id: UserId) => (c.value?.invites.includes(id) ? 'Convite enviado' : null)
function invite(id: UserId) {
  if (feedback(communities.inviteUser(props.id, id), `Convite enviado pra ${nameOf(id)}.`)) inviteOpen.value = false
}

/* ---------- denúncias ---------- */

const report = ref<{ target: ReportTarget; id: string; label: string } | null>(null)
const reportCommunity = () => c.value && (report.value = { target: 'comunidade', id: c.value.id, label: c.value.name })
const reportPost = (p: Post) => (report.value = { target: 'publicacao', id: p.id, label: 'publicação' })

/* ---------- posts ---------- */

const posts = computed(() => feed.list({ communityId: props.id }))
const composerOpen = ref(false)
const editId = ref<string | undefined>()
const openComposer = (id?: string) => { editId.value = id; composerOpen.value = true }
const share = (p: Post) => feedback(feed.repost(p.id, ''), 'Compartilhado no seu feed.')

/* ---------- eventos ---------- */

const events = computed(() => [...(c.value?.events ?? [])].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)))
const eventOpen = ref(false)
const ev = ref({ title: '', description: '', date: '', time: '', game: '' })
const eventValid = computed(() => ev.value.title.trim().length >= 3 && !!ev.value.date && !!ev.value.time)
function openEvent() { ev.value = { title: '', description: '', date: '', time: '', game: c.value?.game ?? '' }; eventOpen.value = true }
function submitEvent() {
  const d = ev.value
  if (feedback(communities.addEvent(props.id, { title: d.title, description: d.description, date: d.date, time: d.time, game: d.game || undefined }), 'Evento criado.')) eventOpen.value = false
}
async function removeEvent(e: CommunityEvent) {
  if (await confirmAction({ title: `Remover "${e.title}"?`, confirm: 'Remover', danger: true })) feedback(communities.removeEvent(props.id, e.id), 'Evento removido.')
}
const going = (e: CommunityEvent) => e.going.includes(ME)
const toggleGoing = (e: CommunityEvent) => feedback(communities.toggleGoing(props.id, e.id), going(e) ? 'Presença removida.' : 'Presença confirmada!')

/* ---------- partidas ---------- */

const commParties = computed(() => parties.byCommunity(props.id))
const newParty = `/partidas/nova?comunidade=${props.id}`

/* ---------- membros ---------- */

const groups = computed(() => {
  const com = c.value
  if (!com) return []
  const rest = com.members.filter((m) => m !== com.ownerId && !com.admins.includes(m) && !com.moderators.includes(m))
  return [
    { label: 'Dono', ids: com.members.includes(com.ownerId) ? [com.ownerId] : [] },
    { label: 'Admins', ids: com.admins.filter((m) => m !== com.ownerId && com.members.includes(m)) },
    { label: 'Moderadores', ids: com.moderators.filter((m) => com.members.includes(m)) },
    { label: 'Membros', ids: rest },
  ].filter((g) => g.ids.length)
})
const RANK = { dono: 3, admin: 2, moderador: 1, membro: 0 }
const canRemove = (id: UserId) => {
  const mine = role.value
  const theirs = c.value ? roleOf(c.value, id) : null
  return !!mine && !!theirs && id !== ME && RANK[mine] >= 1 && RANK[mine] > RANK[theirs]
}
const canChangeRole = (id: UserId) => isAdmin.value && id !== ME && !!c.value && id !== c.value.ownerId
const manageable = (id: UserId) => canRemove(id) || canChangeRole(id)
const menuFor = ref<UserId | null>(null)
const profileLink = (id: UserId) => (id === ME ? '/perfil' : `/jogador/${id}`)
function changeRole(id: UserId, r: 'admin' | 'moderador' | 'membro') {
  if (feedback(communities.setRole(props.id, id, r), `${nameOf(id)} agora é ${r === 'membro' ? 'membro' : r === 'admin' ? 'admin' : 'moderador'}.`)) menuFor.value = null
}
async function kick(id: UserId) {
  if (!(await confirmAction({ title: `Remover ${nameOf(id)}?`, body: 'A pessoa sai da comunidade.', confirm: 'Remover', danger: true }))) return
  if (feedback(communities.removeMember(props.id, id), `${nameOf(id)} foi removido.`)) menuFor.value = null
}

/* ---------- gestão ---------- */

const answer = (id: UserId, accept: boolean) => feedback(communities.answerRequest(props.id, id, accept), accept ? `${nameOf(id)} entrou.` : 'Pedido recusado.')
</script>

<template>
  <AppHeader :title="c?.name ?? 'Comunidade'" back="/comunidades" />

  <main class="page">
    <LoadingSkeleton v-if="load.loading" variant="card" :rows="2" />

    <EmptyState v-else-if="!c" :icon="SearchX" title="Comunidade não encontrada" text="Ela pode ter sido excluída ou o link está errado.">
      <RouterLink to="/comunidades" class="btn">Ver comunidades</RouterLink>
    </EmptyState>

    <template v-else>
      <!-- cabeçalho -->
      <header class="hero">
        <div class="hero-cover" :class="`cover--${c.cover}`"><MediaImg v-if="c.coverMedia" :id="c.coverMedia" /></div>
        <div class="hero-body">
          <span class="hero-avatar" aria-hidden="true"><MediaImg v-if="c.avatarMedia" :id="c.avatarMedia" /><template v-else>{{ c.emoji }}</template></span>
          <h1 class="hero-name">{{ c.name }} <Lock v-if="c.visibility === 'privada'" :size="16" aria-label="Privada" /><span v-if="c.demo" class="demo-tag">demo</span></h1>
          <p class="muted small hero-meta">
            <span><Users :size="14" aria-hidden="true" /> {{ memberCount }} {{ memberCount === 1 ? 'membro' : 'membros' }}</span>
            <span v-if="c.game"><Gamepad2 :size="14" aria-hidden="true" /> {{ gameLabel(c.game) }}</span>
            <span v-if="role" class="strong">{{ { dono: 'Você é o dono', admin: 'Você é admin', moderador: 'Você é moderador', membro: 'Você é membro' }[role] }}</span>
          </p>
          <div v-if="c.categories.length" class="row-wrap"><span v-for="cat in c.categories" :key="cat" class="tag">{{ cat }}</span></div>
          <p class="hero-desc">{{ c.description }}</p>
        </div>
      </header>

      <!-- ações -->
      <div class="row-wrap actions">
        <template v-if="!isMember">
          <template v-if="invited">
            <button class="btn" @click="feedback(communities.acceptInvite(id), 'Você entrou!')"><Check :size="16" aria-hidden="true" /> Aceitar convite</button>
            <button class="btn btn--ghost" @click="feedback(communities.declineInvite(id), 'Convite recusado.')"><X :size="16" aria-hidden="true" /> Recusar</button>
          </template>
          <button v-else-if="requested" class="btn btn--ghost" @click="feedback(communities.cancelRequest(id), 'Pedido cancelado.')"><X :size="16" aria-hidden="true" /> Cancelar pedido</button>
          <button v-else class="btn" @click="join">{{ c.visibility === 'privada' ? 'Pedir pra entrar' : 'Entrar' }}</button>
        </template>
        <template v-else>
          <button class="btn" @click="inviteOpen = true"><UserPlus :size="16" aria-hidden="true" /> Convidar</button>
          <button class="btn btn--ghost" @click="leave"><LogOut :size="16" aria-hidden="true" /> Sair</button>
        </template>
        <button v-if="!isOwner" class="btn btn--ghost" @click="reportCommunity"><Flag :size="16" aria-hidden="true" /> Denunciar</button>
      </div>

      <section v-if="c.rules" class="panel" aria-labelledby="com-regras">
        <h2 id="com-regras" class="section-title">Regras</h2>
        <p class="small rules">{{ c.rules }}</p>
      </section>

      <p v-if="locked" class="notice">Comunidade privada: posts e membros aparecem depois que você entrar.</p>

      <template v-else>
        <div class="seg" role="group" aria-label="Seções da comunidade">
          <button v-for="t in tabs" :key="t.id" type="button" :aria-pressed="tab === t.id" @click="setTab(t.id)">{{ t.label }}</button>
        </div>

        <!-- posts -->
        <section v-if="tab === 'posts'" class="section" aria-label="Posts">
          <button v-if="isMember" class="btn btn--sm self-start" @click="openComposer()"><Plus :size="16" aria-hidden="true" /> Publicar aqui</button>
          <div v-if="posts.length" class="stack">
            <PostCard v-for="p in posts" :key="p.id" :post="p" :now="clock.coarse" @share="share(p)" @edit="openComposer(p.id)" @report="reportPost(p)" />
          </div>
          <EmptyState v-else :icon="Send" title="Ainda não tem posts" :text="isMember ? 'Seja o primeiro a publicar uma jogada, clipe ou convite pra jogar.' : 'Entre na comunidade pra publicar.'">
            <button v-if="isMember" class="btn" @click="openComposer()">Publicar aqui</button>
          </EmptyState>
        </section>

        <!-- eventos -->
        <section v-else-if="tab === 'eventos'" class="section" aria-label="Eventos">
          <button v-if="isStaff" class="btn btn--sm self-start" @click="openEvent"><CalendarPlus :size="16" aria-hidden="true" /> Novo evento</button>
          <ul v-if="events.length" class="stack list-reset">
            <li v-for="e in events" :key="e.id" class="panel">
              <div class="section-head">
                <h3 class="item-title">{{ e.title }}</h3>
                <button v-if="isStaff" class="icon-btn" :aria-label="`Remover evento ${e.title}`" @click="removeEvent(e)"><Trash2 :size="18" aria-hidden="true" /></button>
              </div>
              <p class="small strong">{{ dayLabel(e.date) }} · {{ e.time }}</p>
              <GameBadge v-if="e.game" :game="e.game" />
              <p v-if="e.description" class="small muted">{{ e.description }}</p>
              <div class="row-wrap">
                <div class="faces" aria-hidden="true"><Avatar v-for="u in e.going.slice(0, 5)" :key="u" :name="nameOf(u)" :photo="photoOf(u)" :size="24" /></div>
                <span class="xsmall muted">{{ e.going.length }} {{ e.going.length === 1 ? 'vai' : 'vão' }}</span>
              </div>
              <div class="row-wrap">
                <button v-if="isMember" class="btn btn--sm" :class="{ 'btn--ghost': going(e) }" :aria-pressed="going(e)" @click="toggleGoing(e)">{{ going(e) ? 'Não vou mais' : 'Vou' }}</button>
                <RouterLink :to="newParty" class="link-btn small"><Swords :size="14" aria-hidden="true" /> Criar partida</RouterLink>
              </div>
            </li>
          </ul>
          <EmptyState v-else :icon="CalendarPlus" title="Nenhum evento marcado" :text="isStaff ? 'Crie um evento pra galera marcar presença.' : 'Quando a moderação marcar algo, aparece aqui.'">
            <button v-if="isStaff" class="btn" @click="openEvent">Novo evento</button>
          </EmptyState>
        </section>

        <!-- partidas -->
        <section v-else-if="tab === 'partidas'" class="section" aria-label="Partidas">
          <RouterLink v-if="isMember" :to="newParty" class="btn btn--sm self-start"><Swords :size="16" aria-hidden="true" /> Criar partida da comunidade</RouterLink>
          <div v-if="commParties.length" class="stack">
            <PartyCard v-for="p in commParties" :key="p.id" :party="p" :status="parties.statusOf(p)" />
          </div>
          <EmptyState v-else :icon="Swords" title="Nenhuma partida da comunidade" :text="isMember ? 'Crie uma e chame o pessoal daqui.' : 'Entre na comunidade pra criar partidas com a galera.'">
            <RouterLink v-if="isMember" :to="newParty" class="btn">Criar partida</RouterLink>
          </EmptyState>
        </section>

        <!-- membros -->
        <section v-else-if="tab === 'membros'" class="stack-lg" aria-label="Membros">
          <div v-for="g in groups" :key="g.label" class="section">
            <h2 class="section-title">{{ g.label }} <span class="count-badge">{{ g.ids.length }}</span></h2>
            <ul class="item-list">
              <li v-for="m in g.ids" :key="m" class="member">
                <div class="item">
                  <Avatar :name="nameOf(m)" :photo="photoOf(m)" :size="40" />
                  <div class="item-main">
                    <RouterLink :to="profileLink(m)" class="item-title">{{ m === ME ? 'Você' : nameOf(m) }} <StatusIndicator :status="presenceOf(m)" /></RouterLink>
                  </div>
                  <div v-if="manageable(m)" class="item-actions">
                    <button class="icon-btn" :aria-label="`Gerenciar ${nameOf(m)}`" :aria-expanded="menuFor === m" @click="menuFor = menuFor === m ? null : m"><MoreHorizontal :size="18" aria-hidden="true" /></button>
                  </div>
                </div>
                <div v-if="menuFor === m" class="row-wrap menu">
                  <template v-if="canChangeRole(m)">
                    <button v-if="isOwner && roleOf(c, m) !== 'admin'" class="btn btn--ghost btn--sm" @click="changeRole(m, 'admin')">Tornar admin</button>
                    <button v-if="roleOf(c, m) !== 'moderador'" class="btn btn--ghost btn--sm" @click="changeRole(m, 'moderador')">Tornar moderador</button>
                    <button v-if="roleOf(c, m) !== 'membro'" class="btn btn--ghost btn--sm" @click="changeRole(m, 'membro')">Tornar membro</button>
                  </template>
                  <button v-if="canRemove(m)" class="btn btn--danger btn--sm" @click="kick(m)">Remover</button>
                </div>
              </li>
            </ul>
          </div>
        </section>

        <!-- gestão -->
        <section v-else-if="tab === 'admin' && isStaff" class="stack-lg" aria-label="Gestão">
          <div class="section">
            <div class="section-head">
              <h2 class="section-title">Pedidos de entrada</h2>
              <span v-if="c.requests.length" class="count-badge">{{ c.requests.length }}</span>
            </div>
            <ul v-if="c.requests.length" class="item-list">
              <li v-for="u in c.requests" :key="u" class="item">
                <Avatar :name="nameOf(u)" :photo="photoOf(u)" :size="40" />
                <div class="item-main"><RouterLink :to="profileLink(u)" class="item-title">{{ nameOf(u) }}</RouterLink></div>
                <div class="item-actions">
                  <button class="icon-btn" :aria-label="`Recusar ${nameOf(u)}`" @click="answer(u, false)"><X :size="18" aria-hidden="true" /></button>
                  <button class="btn btn--sm" :aria-label="`Aceitar ${nameOf(u)}`" @click="answer(u, true)"><Check :size="16" aria-hidden="true" /> Aceitar</button>
                </div>
              </li>
            </ul>
            <p v-else class="muted small">Nenhum pedido pendente.</p>
          </div>

          <div class="section">
            <h2 class="section-title">Convites pendentes</h2>
            <ul v-if="c.invites.filter((u) => u !== ME).length" class="item-list">
              <li v-for="u in c.invites.filter((x) => x !== ME)" :key="u" class="item">
                <Avatar :name="nameOf(u)" :photo="photoOf(u)" :size="40" />
                <div class="item-main"><RouterLink :to="profileLink(u)" class="item-title">{{ nameOf(u) }}</RouterLink><span class="item-meta">Aguardando resposta</span></div>
              </li>
            </ul>
            <p v-else class="muted small">Nenhum convite pendente.</p>
          </div>

          <div class="section">
            <h2 class="section-title">Comunidade</h2>
            <div class="row-wrap">
              <RouterLink v-if="isAdmin" :to="`/comunidades/${id}/editar`" class="btn btn--ghost btn--sm"><Pencil :size="16" aria-hidden="true" /> Editar comunidade</RouterLink>
              <button v-if="isOwner" class="btn btn--danger btn--sm" @click="removeCommunity"><Trash2 :size="16" aria-hidden="true" /> Excluir comunidade</button>
            </div>
          </div>
        </section>
      </template>
    </template>
  </main>

  <PickUserSheet :open="inviteOpen" title="Convidar pra comunidade" action="Convidar" :users="candidates" :disabled="inviteBlocked" empty="Ninguém pra convidar agora." @close="inviteOpen = false" @pick="invite" />

  <ReportSheet v-if="report" :open="!!report" :target="report.target" :target-id="report.id" :label="report.label" @close="report = null" />

  <PostComposer :open="composerOpen" :community-id="id" :edit-id="editId" @close="composerOpen = false" />

  <Sheet :open="eventOpen" title="Novo evento" :subtitle="c?.name" @close="eventOpen = false">
    <form class="form" @submit.prevent="submitEvent">
      <label class="field"><span>Título</span><input v-model="ev.title" class="input" maxlength="60" autocomplete="off" placeholder="Ex.: Scrim de sábado" /></label>
      <label class="field"><span>Descrição (opcional)</span><textarea v-model="ev.description" class="input" rows="2" maxlength="200" /></label>
      <div class="pair">
        <label class="field"><span>Data</span><input v-model="ev.date" type="date" class="input" :min="isoDate()" /></label>
        <label class="field"><span>Horário</span><input v-model="ev.time" type="time" class="input" /></label>
      </div>
      <label class="field">
        <span>Jogo (opcional)</span>
        <select v-model="ev.game" class="input">
          <option value="">Qualquer</option>
          <option v-for="g in GAMES" :key="g.id" :value="g.id">{{ g.name }}</option>
        </select>
      </label>
      <button type="submit" class="btn btn--block" :disabled="!eventValid">Criar evento</button>
    </form>
  </Sheet>
</template>

<style scoped>
.hero { border-radius: var(--radius-lg); overflow: hidden; background: var(--color-surface); border: 1px solid var(--color-line); }
.hero-cover { height: 7rem; overflow: hidden; }
.hero-body { display: grid; gap: var(--space-xs); padding: 0 var(--space-md) var(--space-md); }
.hero-avatar { width: 4.5rem; height: 4.5rem; margin-top: -2.25rem; display: grid; place-items: center; overflow: hidden; border-radius: var(--radius-lg); background: #000; box-shadow: 0 0 0 4px var(--color-surface); font-size: 2.25rem; }
.hero-name { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; font-size: var(--text-lg); overflow-wrap: anywhere; }
.hero-meta { display: flex; flex-wrap: wrap; gap: var(--space-xs) var(--space-sm); }
.hero-meta span { display: inline-flex; align-items: center; gap: 4px; }
.hero-desc { color: var(--color-text-2); overflow-wrap: anywhere; }
.actions { align-items: center; }
.rules { white-space: pre-line; overflow-wrap: anywhere; }
.self-start { align-self: flex-start; }
.list-reset { list-style: none; margin: 0; padding: 0; }
.stack-lg { display: grid; gap: var(--space-lg); }
.faces { display: flex; }
.faces > * { margin-left: -6px; }
.faces > :first-child { margin-left: 0; }
.member { display: grid; }
.menu { padding: 0 var(--space-md) var(--space-sm); }
</style>
