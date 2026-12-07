<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { Ban, Flag, Gamepad2, MapPin, MessageCircle, Mic, MicOff, Monitor, MoreHorizontal, Star, UserPlus, UserX } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import LoadingSkeleton from '@/shared/components/LoadingSkeleton.vue'
import StatusIndicator from '@/shared/components/StatusIndicator.vue'
import GameBadge from '@/shared/components/GameBadge.vue'
import EloBadge from '@/shared/components/EloBadge.vue'
import WhyMatch from '@/shared/components/WhyMatch.vue'
import WeekView from '@/shared/components/WeekView.vue'
import ReputationPanel from '@/shared/components/ReputationPanel.vue'
import PostCard from '@/shared/components/PostCard.vue'
import CommunityCard from '@/shared/components/CommunityCard.vue'
import TeamCard from '@/shared/components/TeamCard.vue'
import InviteSheet from '@/shared/components/InviteSheet.vue'
import ReviewSheet from '@/shared/components/ReviewSheet.vue'
import ReportSheet from '@/shared/components/ReportSheet.vue'
import ShareSheet from '@/shared/components/ShareSheet.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import { friendsService } from '@/services/friends.service'
import PlusSheet from '@/features/plus/PlusSheet.vue'
import { hoursLabel, weeklyOverlap } from '@/domain/availability'
import { gameLabel } from '@/domain/games'
import { ME } from '@/domain/types'
import { db } from '@/services/local/db'
import { clock } from '@/services/local/simulator'
import { availabilityService } from '@/services/availability.service'
import { reputationService } from '@/services/reputation.service'
import { usersService } from '@/services/users.service'
import { useFinduo } from '@/stores/finduo'
import { useChat } from '@/stores/chat'
import { useSafety } from '@/stores/safety'
import { useFeed } from '@/stores/social'
import { drop } from '@/shared/lib/motion'
import { confirmAction, feedback, toast, simulatedLoad } from '@/shared/composables/feedback'

const props = defineProps<{ id: string }>()
const router = useRouter()
const store = useFinduo()
const chat = useChat()
const safety = useSafety()
const feed = useFeed()

watchEffect(() => { if (props.id === ME) router.replace('/perfil') })
const u = computed(() => usersService.get(props.id))
const blocked = computed(() => safety.blocked.includes(props.id))
const compat = computed(() => usersService.compatWithUser(props.id))
const overlap = computed(() => (u.value ? weeklyOverlap(availabilityService.mine(), u.value.availability) : null))
const canReview = computed(() => reputationService.canReview(props.id))
const posts = computed(() => feed.list({ authorId: props.id }).slice(0, 3))
const communities = computed(() => db.communities.filter((c) => c.members.includes(props.id) && (c.visibility === 'publica' || c.members.includes(ME))))
const teams = computed(() => db.teams.filter((t) => t.members.some((m) => m.userId === props.id)))
const ids = computed(() => Object.entries(u.value?.ids ?? {}).filter(([, v]) => v))
const ID_LABEL: Record<string, string> = { riot: 'Riot ID', steam: 'Steam', epic: 'Epic', battletag: 'BattleTag', discord: 'Discord' }

const menu = ref(false)
const inviteOpen = ref(false)
const reviewOpen = ref(false)
const reportOpen = ref(false)
const plusOpen = ref(false)
const sharing = ref<string | null>(null)

function talk() {
  const r = chat.startDm(props.id)
  if (feedback(r)) router.push(`/matches/${r.value}`)
}
function fav() {
  toast(store.toggleFavorite(props.id) ? 'Salvo nos favoritos.' : 'Tirado dos favoritos.')
}
async function block() {
  menu.value = false
  if (!u.value) return
  if (await confirmAction({ title: `Bloquear ${u.value.tag}?`, body: 'Essa pessoa some do deck, do feed, das partidas e das conversas. Dá pra desbloquear em Privacidade.', confirm: 'Bloquear', danger: true })) feedback(safety.block(props.id), `${u.value.tag} bloqueado.`)
}

const load = simulatedLoad()

async function addFriend() {
  if (!u.value) return
  try {
    await friendsService.add({ id: props.id, name: u.value.tag, photo: u.value.photo })
    toast(friendsService.statusOf(props.id) === 'friend' ? `${u.value.tag} agora é seu amigo.` : 'Pedido de amizade enviado.')
  } catch {
    toast('Não deu pra enviar o pedido.', 'erro')
  }
}
</script>

<template>
  <AppHeader :title="u?.tag ?? 'Jogador'" back :bell="false">
    <div v-if="u" class="menu-wrap">
      <button class="icon-btn" aria-label="Mais opções" :aria-expanded="menu" @click="menu = !menu"><MoreHorizontal :size="22" aria-hidden="true" /></button>
      <Transition :css="false" @enter="drop.enter" @leave="drop.leave">
        <div v-if="menu" class="menu" role="menu">
          <button v-if="!blocked && friendsService.statusOf(id) === 'none'" role="menuitem" @click="menu = false; addFriend()"><UserPlus :size="16" aria-hidden="true" /> Adicionar amigo</button>
          <button role="menuitem" @click="menu = false; reportOpen = true"><Flag :size="16" aria-hidden="true" /> Denunciar perfil</button>
          <button v-if="!blocked" role="menuitem" class="danger" @click="block"><Ban :size="16" aria-hidden="true" /> Bloquear</button>
          <button v-else role="menuitem" @click="menu = false; safety.unblock(id); toast('Desbloqueado.')"><UserX :size="16" aria-hidden="true" /> Desbloquear</button>
        </div>
      </Transition>
    </div>
  </AppHeader>

  <main v-if="load.loading" class="page"><LoadingSkeleton variant="profile" :rows="2" /></main>
  <main v-else class="page">
    <EmptyState v-if="!u" :icon="UserX" title="Jogador não encontrado" text="O link está errado ou o perfil não existe mais.">
      <RouterLink to="/" class="btn">Voltar pro deck</RouterLink>
    </EmptyState>

    <EmptyState v-else-if="blocked" :icon="Ban" :title="`Você bloqueou ${u.tag}`" text="Desbloqueie pra ver o perfil e voltar a conversar.">
      <button class="btn" @click="safety.unblock(id); toast('Desbloqueado.')">Desbloquear</button>
    </EmptyState>

    <template v-else>
      <section class="hero" aria-label="Perfil">
        <img :src="u.photo" alt="" class="hero-img" fetchpriority="high" />
        <div class="hero-shade" aria-hidden="true" />
        <div class="hero-info">
          <StatusIndicator :status="u.presence" label class="hero-status" />
          <h2 class="hero-name">{{ u.tag }}</h2>
          <p class="hero-sub">
            <span><MapPin :size="14" aria-hidden="true" /> {{ u.region }}</span>
            <span><Monitor :size="14" aria-hidden="true" /> {{ u.platform }}</span>
            <span><component :is="u.mic ? Mic : MicOff" :size="14" aria-hidden="true" /> {{ u.mic ? 'Com mic' : 'Só chat' }}</span>
          </p>
        </div>
        <span class="demo-tag hero-demo">jogador de demonstração</span>
      </section>

      <div class="actions">
        <button class="btn" @click="talk"><MessageCircle :size="17" aria-hidden="true" /> Mensagem</button>
        <button class="btn btn--ghost" @click="inviteOpen = true"><UserPlus :size="17" aria-hidden="true" /> Convidar</button>
        <button class="btn btn--ghost btn--icon" :class="{ fav: store.favorites.includes(id) }" :aria-pressed="store.favorites.includes(id)" aria-label="Favoritar" @click="fav"><Star :size="18" aria-hidden="true" /></button>
      </div>
      <p v-if="u.acceptsMessages === 'matches' && !usersService.isMatched(id)" class="hint">{{ u.tag }} só aceita mensagem de matches.</p>

      <p v-if="u.bio" class="bio">{{ u.bio }}</p>

      <WhyMatch v-if="compat" :compat="compat" :plus="store.isPlus" @upgrade="plusOpen = true" />

      <section class="section" aria-labelledby="games-title">
        <h3 id="games-title" class="section-title">Jogos e elo</h3>
        <ul class="item-list">
          <li v-for="g in u.games" :key="g.game" class="item">
            <GameBadge :game="g.game" />
            <span class="item-main"><span class="item-title">{{ gameLabel(g.game) }}</span><span class="item-meta">{{ g.role }} · {{ u.hours[g.game] ?? 0 }} h jogadas <span class="demo-tag">demo</span></span></span>
            <EloBadge :rank="g.rank" :game="g.game" />
          </li>
        </ul>
      </section>

      <section class="section" aria-labelledby="style-title">
        <h3 id="style-title" class="section-title">Estilo e objetivos</h3>
        <ul class="tags">
          <li class="tag tag--brand">{{ u.vibe }}</li>
          <li v-for="s in u.styles.filter((x) => x !== u?.vibe)" :key="s" class="tag tag--brand">{{ s }}</li>
          <li v-for="g in u.goals" :key="g" class="tag tag--goal">{{ g }}</li>
        </ul>
        <ul v-if="ids.length" class="tags">
          <li v-for="[k, v] in ids" :key="k" class="tag"><Gamepad2 :size="12" aria-hidden="true" /> {{ ID_LABEL[k] }}: {{ v }}</li>
        </ul>
      </section>

      <section class="section" aria-labelledby="agenda-title">
        <div class="section-head">
          <h3 id="agenda-title" class="section-title">Horários</h3>
          <span v-if="overlap" class="small strong">{{ overlap.minutes ? `${hoursLabel(overlap.minutes)} em comum` : 'Sem horário em comum' }}</span>
        </div>
        <div class="panel"><WeekView :mine="availabilityService.mine()" :other="u.availability" :other-name="u.tag" /></div>
      </section>

      <ReputationPanel :user-id="id" />
      <button class="btn btn--ghost btn--block" :disabled="!canReview.ok" @click="reviewOpen = true"><Star :size="16" aria-hidden="true" /> Avaliar {{ u.tag }}</button>
      <p v-if="!canReview.ok" class="hint">{{ canReview.error }}</p>

      <section v-if="teams.length" class="section" aria-labelledby="teams-title">
        <h3 id="teams-title" class="section-title">Times</h3>
        <TeamCard v-for="t in teams" :key="t.id" :team="t" />
      </section>
      <section v-if="communities.length" class="section" aria-labelledby="comm-title">
        <h3 id="comm-title" class="section-title">Comunidades</h3>
        <CommunityCard v-for="c in communities.slice(0, 3)" :key="c.id" :community="c" />
      </section>
      <section v-if="posts.length" class="section" aria-labelledby="posts-title">
        <h3 id="posts-title" class="section-title">Publicações</h3>
        <PostCard v-for="p in posts" :key="p.id" :post="p" :now="clock.coarse" @share="sharing = p.id" @report="reportOpen = true" />
      </section>
    </template>
  </main>

  <InviteSheet :open="inviteOpen" :user-id="id" @close="inviteOpen = false" />
  <ReviewSheet :open="reviewOpen" :user-id="id" @close="reviewOpen = false" />
  <ReportSheet :open="reportOpen" target="perfil" :target-id="id" :label="u?.tag ?? 'perfil'" @close="reportOpen = false" />
  <ShareSheet :open="!!sharing" :post-id="sharing ?? ''" @close="sharing = null" />
  <PlusSheet :open="plusOpen" reason="A nota de cada fator da compatibilidade é do Plus." @close="plusOpen = false" />
</template>

<style scoped>
.menu-wrap { position: relative; }
.menu { position: absolute; right: 0; top: calc(100% + 4px); z-index: 20; min-width: 11rem; display: grid; padding: 6px; border-radius: var(--radius-md); background: var(--color-surface-2); box-shadow: 0 16px 40px rgb(0 0 0 / 0.6); }
.menu button { display: flex; align-items: center; gap: var(--space-xs); padding: var(--space-xs) var(--space-sm); border: 0; border-radius: var(--radius-sm); background: none; color: var(--color-text); text-align: left; cursor: pointer; font-size: var(--text-sm); }
.menu button:hover { background: var(--color-surface-3); }
.menu .danger { color: var(--color-pass); }
.hero { position: relative; aspect-ratio: 4 / 4.4; border-radius: var(--radius-xl); overflow: hidden; background: var(--color-surface-2); }
.hero-img { width: 100%; height: 100%; object-fit: cover; display: block; }
.hero-shade { position: absolute; inset: 0; background: linear-gradient(to bottom, transparent 45%, rgb(0 0 0 / 0.88)); }
.hero-info { position: absolute; left: 0; right: 0; bottom: 0; padding: var(--space-lg); display: grid; gap: var(--space-2xs); color: #fff; }
.hero-status { --ring: transparent; }
.hero-status :deep(.status-label) { color: #fff; }
.hero-name { font-size: var(--text-3xl); font-weight: 800; letter-spacing: -0.03em; overflow-wrap: anywhere; }
.hero-sub { display: flex; flex-wrap: wrap; gap: var(--space-2xs) var(--space-md); font-size: var(--text-sm); color: rgb(255 255 255 / 0.85); }
.hero-sub span { display: inline-flex; align-items: center; gap: 4px; }
.hero-demo { position: absolute; top: var(--space-sm); left: var(--space-sm); background: rgb(0 0 0 / 0.55); }
.actions { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto; gap: var(--space-xs); }
.actions .btn:not(.btn--icon) { padding-inline: var(--space-sm); }
.fav { color: var(--color-undo); }
.fav svg { fill: currentColor; }
.bio { color: var(--color-text-2); line-height: 1.6; }
.tag { display: inline-flex; align-items: center; gap: 4px; }
</style>
