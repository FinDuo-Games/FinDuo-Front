<script setup lang="ts">
import { computed, ref } from 'vue'
import { Bookmark, CalendarClock, Heart, Link2, MessageCircle, MoreHorizontal, Pencil, Play, Repeat2, Share2, Flag, Trash2 } from 'lucide-vue-next'
import Avatar from '@/shared/components/Avatar.vue'
import GameBadge from '@/shared/components/GameBadge.vue'
import MediaImg from '@/shared/components/MediaImg.vue'
import { timeAgo, dayLabel } from '@/domain/time'
import { ME, type Post } from '@/domain/types'
import { KIND_LABEL, feedService, postById } from '@/services/feed.service'
import { nameOf, photoOf } from '@/services/users.service'
import { partyById } from '@/services/parties.service'
import { communityById } from '@/services/communities.service'
import { bounce, drop, haptic } from '@/shared/lib/motion'
import { confirmAction, feedback } from '@/shared/composables/feedback'

/** Publicação do feed. Curtir, salvar e excluir resolvem aqui; compartilhar/editar/denunciar sobem como eventos. */
const props = withDefaults(defineProps<{ post: Post; now: number; full?: boolean }>(), {})
const emit = defineEmits<{ share: []; edit: []; report: [] }>()

const mine = computed(() => props.post.authorId === ME)
const liked = computed(() => props.post.likes.includes(ME))
const saved = computed(() => props.post.saves.includes(ME))
const source = computed(() => (props.post.sharedFrom ? postById(props.post.sharedFrom) : undefined))
const party = computed(() => (props.post.partyId ? partyById(props.post.partyId) : undefined))
const community = computed(() => (props.post.communityId ? communityById(props.post.communityId) : undefined))
const menu = ref(false)

function like(e: Event) {
  const r = feedService.toggleLike(props.post.id)
  if (r.ok && r.value) {
    haptic(10)
    bounce((e.currentTarget as HTMLElement).querySelector('svg'), 1.35)
  }
}
function save() {
  const r = feedService.toggleSave(props.post.id)
  if (r.ok) feedback(r, r.value ? 'Salvo nos seus posts salvos.' : 'Removido dos salvos.')
}
async function remove() {
  menu.value = false
  if (await confirmAction({ title: 'Excluir publicação?', body: 'Ela some do feed e não dá pra desfazer.', confirm: 'Excluir', danger: true })) {
    feedback(feedService.remove(props.post.id), 'Publicação excluída.')
  }
}
const host = (url: string) => {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}
</script>

<template>
  <article class="post" :aria-label="`Publicação de ${nameOf(post.authorId)}`">
    <header class="post-head">
      <RouterLink :to="mine ? '/perfil' : `/jogador/${post.authorId}`" class="author">
        <Avatar :name="nameOf(post.authorId)" :photo="photoOf(post.authorId)" :size="40" />
        <span class="item-main">
          <span class="author-name">{{ nameOf(post.authorId) }}</span>
          <span class="post-meta">
            {{ KIND_LABEL[post.kind] }} · {{ timeAgo(post.at, now) }}<template v-if="post.editedAt"> · editado</template>
          </span>
        </span>
      </RouterLink>
      <GameBadge v-if="post.game" :game="post.game" size="sm" />
      <div class="menu-wrap">
        <button class="icon-btn" aria-label="Mais opções" :aria-expanded="menu" @click="menu = !menu"><MoreHorizontal :size="20" aria-hidden="true" /></button>
        <Transition :css="false" @enter="drop.enter" @leave="drop.leave">
          <div v-if="menu" class="menu" role="menu" @click="menu = false">
            <template v-if="mine">
              <button role="menuitem" @click="emit('edit')"><Pencil :size="16" aria-hidden="true" /> Editar</button>
              <button role="menuitem" class="danger" @click.stop="remove"><Trash2 :size="16" aria-hidden="true" /> Excluir</button>
            </template>
            <button v-else role="menuitem" class="danger" @click="emit('report')"><Flag :size="16" aria-hidden="true" /> Denunciar</button>
          </div>
        </Transition>
      </div>
    </header>

    <RouterLink v-if="community" :to="`/comunidades/${community.id}`" class="in-community">em {{ community.emoji }} {{ community.name }}</RouterLink>
    <p v-if="post.text" class="post-text" :class="{ 'post-text--clamp': !full }">{{ post.text }}</p>

    <div v-if="post.mediaId" class="media"><MediaImg :id="post.mediaId" :alt="`Imagem de ${nameOf(post.authorId)}`" /></div>
    <div v-else-if="post.demoVisual" class="media demo-visual" :class="`cover--${post.demoVisual.tone}`" role="img" :aria-label="`${post.demoVisual.label} de demonstração`">
      <span class="dv-play" v-if="post.kind === 'clipe' || post.kind === 'jogada'"><Play :size="26" aria-hidden="true" /></span>
      <span class="dv-label">{{ post.demoVisual.label }}</span>
      <span class="demo-tag dv-tag">prévia de demonstração</span>
    </div>
    <a v-if="post.link" :href="post.link" target="_blank" rel="noopener noreferrer nofollow" class="link-card">
      <Link2 :size="16" aria-hidden="true" /> <span>{{ host(post.link) }}</span> <span class="muted xsmall">abre fora do FinDuo</span>
    </a>
    <RouterLink v-if="party" :to="`/partidas/${party.id}`" class="party-card">
      <CalendarClock :size="18" aria-hidden="true" />
      <span class="item-main"><span class="strong">{{ party.title }}</span><span class="muted xsmall">{{ dayLabel(party.date) }}, {{ party.time }} · {{ party.participants.length }}/{{ party.size }}</span></span>
    </RouterLink>
    <RouterLink v-if="source" :to="`/feed/${source.id}`" class="shared">
      <span class="shared-head"><Repeat2 :size="14" aria-hidden="true" /> {{ nameOf(source.authorId) }} · {{ KIND_LABEL[source.kind] }}</span>
      <span class="shared-text">{{ source.text }}</span>
    </RouterLink>
    <p v-else-if="post.sharedFrom" class="muted small">A publicação original foi excluída.</p>

    <footer class="actions">
      <button class="act" :class="{ on: liked }" :aria-pressed="liked" :aria-label="liked ? 'Descurtir' : 'Curtir'" @click="like($event)">
        <Heart :size="20" aria-hidden="true" /> <span>{{ post.likes.length }}</span>
      </button>
      <RouterLink :to="`/feed/${post.id}`" class="act" :aria-label="`Comentários (${post.comments.length})`">
        <MessageCircle :size="20" aria-hidden="true" /> <span>{{ post.comments.length }}</span>
      </RouterLink>
      <button class="act" aria-label="Compartilhar no FinDuo" @click="emit('share')">
        <Share2 :size="19" aria-hidden="true" /> <span>{{ post.shares }}</span>
      </button>
      <span class="spacer" />
      <span v-if="post.demo" class="demo-tag">demo</span>
      <button class="act" :class="{ on: saved }" :aria-pressed="saved" :aria-label="saved ? 'Tirar dos salvos' : 'Salvar'" @click="save">
        <Bookmark :size="19" aria-hidden="true" />
      </button>
    </footer>
  </article>
</template>

<style scoped>
.post { display: grid; gap: var(--space-sm); padding: var(--space-md); border-radius: var(--radius-lg); background: var(--color-surface); border: 1px solid var(--color-line); min-width: 0; }
.post-head { display: flex; align-items: center; gap: var(--space-xs); }
.author { flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--space-sm); color: inherit; text-decoration: none; }
.author-name { font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.post-meta { color: var(--color-muted); font-size: var(--text-xs); }
.menu-wrap { position: relative; }
.menu { position: absolute; right: 0; top: calc(100% + 4px); z-index: 5; min-width: 10rem; display: grid; padding: 6px; border-radius: var(--radius-md); background: var(--color-surface-2); box-shadow: 0 16px 40px rgb(0 0 0 / 0.6); }
.menu button { display: flex; align-items: center; gap: var(--space-xs); padding: var(--space-xs) var(--space-sm); border: 0; border-radius: var(--radius-sm); background: none; color: var(--color-text); text-align: left; cursor: pointer; font-size: var(--text-sm); }
.menu button:hover { background: var(--color-surface-3); }
.menu .danger { color: var(--color-pass); }
.in-community { justify-self: start; font-size: var(--text-xs); font-weight: 600; color: var(--color-brand-2); text-decoration: none; }
.post-text { white-space: pre-line; overflow-wrap: anywhere; line-height: 1.5; }
.post-text--clamp { display: -webkit-box; -webkit-line-clamp: 6; -webkit-box-orient: vertical; overflow: hidden; }
.media { border-radius: var(--radius-md); overflow: hidden; aspect-ratio: 16 / 10; background: var(--color-surface-2); }
.demo-visual { position: relative; display: grid; place-items: center; color: #fff; }
.dv-play { width: 3.5rem; height: 3.5rem; display: grid; place-items: center; border-radius: 50%; background: rgb(0 0 0 / 0.45); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
.dv-label { position: absolute; left: var(--space-sm); bottom: var(--space-sm); font-weight: 700; font-size: var(--text-sm); text-shadow: 0 1px 8px rgb(0 0 0 / 0.5); }
.dv-tag { position: absolute; right: var(--space-sm); top: var(--space-sm); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); }
.link-card, .party-card { display: flex; align-items: center; gap: var(--space-xs); padding: var(--space-sm) var(--space-md); border-radius: var(--radius-md); background: var(--color-surface-2); color: var(--color-text); text-decoration: none; font-size: var(--text-sm); min-width: 0; }
.link-card span:nth-child(2) { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.party-card svg { color: var(--color-brand-2); flex: none; }
.shared { display: grid; gap: 4px; padding: var(--space-sm) var(--space-md); border-radius: var(--radius-md); border: 1px solid var(--color-line-strong); color: var(--color-text); text-decoration: none; }
.shared-head { display: flex; align-items: center; gap: 5px; font-size: var(--text-xs); font-weight: 700; color: var(--color-text-2); }
.shared-text { font-size: var(--text-sm); color: var(--color-text-2); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.actions { display: flex; align-items: center; gap: var(--space-2xs); margin: 0 calc(var(--space-xs) * -1) calc(var(--space-xs) * -1); }
.act { display: inline-flex; align-items: center; gap: 6px; min-height: 2.25rem; padding: 0 var(--space-xs); border: 0; border-radius: var(--radius-btn); background: none; color: var(--color-text-2); font-size: var(--text-sm); font-weight: 600; cursor: pointer; text-decoration: none; transition: color var(--dur-micro), background-color var(--dur-micro); }
.act:hover { background: var(--color-surface-2); color: var(--color-text); }
.act.on { color: var(--color-pass); }
.act.on svg { fill: currentColor; }
.act[aria-label='Tirar dos salvos'] { color: var(--color-brand-2); }
.spacer { flex: 1; }
</style>
