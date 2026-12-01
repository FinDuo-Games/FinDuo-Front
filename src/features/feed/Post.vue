<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Flag, Newspaper, SendHorizontal, Trash2 } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import LoadingSkeleton from '@/shared/components/LoadingSkeleton.vue'
import Avatar from '@/shared/components/Avatar.vue'
import PostCard from '@/shared/components/PostCard.vue'
import PostComposer from '@/shared/components/PostComposer.vue'
import ShareSheet from '@/shared/components/ShareSheet.vue'
import ReportSheet from '@/shared/components/ReportSheet.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import { timeAgo } from '@/domain/time'
import { ME, type ReportTarget } from '@/domain/types'
import { clock } from '@/services/local/simulator'
import { nameOf, photoOf } from '@/services/users.service'
import { useFeed } from '@/stores/social'
import { useSafety } from '@/stores/safety'
import { confirmAction, feedback, simulatedLoad } from '@/shared/composables/feedback'

const props = defineProps<{ id: string }>()
const feed = useFeed()
const safety = useSafety()
const router = useRouter()

const post = computed(() => feed.get(props.id))
const hidden = computed(() => !!post.value && safety.blocked.includes(post.value.authorId))
const comments = computed(() => post.value?.comments.filter((c) => !safety.blocked.includes(c.authorId)) ?? [])
const text = ref('')
function send() {
  if (feedback(feed.comment(props.id, text.value))) text.value = ''
}
async function removeComment(id: string) {
  if (await confirmAction({ title: 'Apagar comentário?', confirm: 'Apagar', danger: true })) feedback(feed.removeComment(props.id, id), 'Comentário apagado.')
}

const composer = ref(false)
const sharing = ref(false)
const report = ref<{ target: ReportTarget; id: string; label: string } | null>(null)
const link = (id: string) => (id === ME ? '/perfil' : `/jogador/${id}`)

const load = simulatedLoad()
</script>

<template>
  <AppHeader title="Publicação" back="/feed" />
  <main v-if="load.loading" class="page"><LoadingSkeleton variant="detail" :rows="2" /></main>
  <main v-else class="page">
    <EmptyState v-if="!post || hidden" :icon="Newspaper" title="Publicação indisponível" text="Ela foi excluída ou é de alguém que você bloqueou.">
      <button class="btn" @click="router.push('/feed')">Voltar pro feed</button>
    </EmptyState>

    <template v-else>
      <PostCard :post="post" :now="clock.coarse" full @share="sharing = true" @edit="composer = true" @report="report = { target: 'publicacao', id: post.id, label: 'publicação' }" />

      <section class="section" aria-labelledby="c-title">
        <h2 id="c-title" class="section-title">Comentários · {{ comments.length }}</h2>
        <p v-if="!comments.length" class="muted small">Ninguém comentou ainda. Puxa o assunto!</p>
        <ul v-else class="item-list">
          <li v-for="c in comments" :key="c.id" class="comment">
            <RouterLink :to="link(c.authorId)" class="ava"><Avatar :name="nameOf(c.authorId)" :photo="photoOf(c.authorId)" :size="34" /></RouterLink>
            <div class="c-body">
              <p class="c-head"><RouterLink :to="link(c.authorId)" class="c-name">{{ nameOf(c.authorId) }}</RouterLink> <span class="muted xsmall">{{ timeAgo(c.at, clock.coarse) }}</span> <span v-if="c.simulated" class="demo-tag">simulação</span></p>
              <p class="c-text">{{ c.text }}</p>
            </div>
            <button v-if="c.authorId === ME || post.authorId === ME" class="icon-btn" :aria-label="`Apagar comentário de ${nameOf(c.authorId)}`" @click="removeComment(c.id)"><Trash2 :size="15" aria-hidden="true" /></button>
            <button v-else class="icon-btn" :aria-label="`Denunciar comentário de ${nameOf(c.authorId)}`" @click="report = { target: 'comentario', id: c.id, label: 'comentário' }"><Flag :size="15" aria-hidden="true" /></button>
          </li>
        </ul>
      </section>

      <form class="composer" @submit.prevent="send">
        <label class="visually-hidden" for="comment">Comentário</label>
        <input id="comment" v-model="text" class="input" maxlength="300" placeholder="Escreva um comentário" autocomplete="off" />
        <button class="btn btn--icon" type="submit" :disabled="!text.trim()" aria-label="Comentar"><SendHorizontal :size="18" aria-hidden="true" /></button>
      </form>
    </template>
  </main>

  <PostComposer :open="composer" :edit-id="id" @close="composer = false" />
  <ShareSheet :open="sharing" :post-id="id" @close="sharing = false" />
  <ReportSheet :open="!!report" :target="report?.target ?? 'publicacao'" :target-id="report?.id ?? ''" :label="report?.label ?? ''" :context="id" @close="report = null" />
</template>

<style scoped>
.comment { display: flex; align-items: flex-start; gap: var(--space-sm); padding: var(--space-xs) 0; }
.ava { flex: none; border-radius: 50%; }
.c-body { flex: 1; min-width: 0; display: grid; gap: 2px; }
.c-head { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.c-name { font-weight: 700; font-size: var(--text-sm); color: var(--color-text); text-decoration: none; }
.c-text { font-size: var(--text-sm); color: var(--color-text-2); overflow-wrap: anywhere; }
.composer { position: sticky; bottom: calc(var(--tabbar-space) + var(--space-xs)); display: flex; gap: var(--space-xs); padding: var(--space-xs); border-radius: var(--radius-lg); background: var(--color-surface); box-shadow: 0 -8px 24px rgb(0 0 0 / 0.4); }
</style>
