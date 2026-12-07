<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Search, UserPlus, Users } from 'lucide-vue-next'
import AppHeader from '@/shared/components/AppHeader.vue'
import Avatar from '@/shared/components/Avatar.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import { toast } from '@/shared/composables/feedback'
import { friends, friendsService, type FriendEntry } from '@/services/friends.service'

const router = useRouter()
const q = ref('')
const results = ref<FriendEntry[]>([])
const searching = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

watch(q, (v) => {
  clearTimeout(timer)
  if (v.trim().length < 2) {
    results.value = []
    return
  }
  timer = setTimeout(async () => {
    searching.value = true
    try {
      results.value = await friendsService.search(v)
    } catch {
      toast('Não deu pra buscar agora.', 'erro')
    } finally {
      searching.value = false
    }
  }, 300)
})

onMounted(() => void friendsService.refresh().catch(() => toast('Não deu pra carregar seus amigos.', 'erro')))

async function run(action: () => Promise<unknown>, ok: string) {
  try {
    await action()
    toast(ok)
  } catch {
    toast('Não deu certo. Tente de novo.', 'erro')
  }
}

const ACTION = { none: 'Adicionar', outgoing: 'Pedido enviado', incoming: 'Aceitar', friend: 'Amigos' } as const
function onResult(u: FriendEntry) {
  const s = friendsService.statusOf(u.id)
  if (s === 'none') void run(() => friendsService.add(u), 'Pedido de amizade enviado.')
  else if (s === 'incoming') void run(() => friendsService.accept(u.id), 'Agora vocês são amigos.')
}
const open = (id: string) => router.push(`/jogador/${id}`)
</script>

<template>
  <AppHeader title="Amigos" back="/perfil" />
  <main class="page">
    <div class="search">
      <Search :size="16" class="search-icon" aria-hidden="true" />
      <input v-model="q" class="input search-input" placeholder="Buscar jogador pelo nick" aria-label="Buscar jogador pelo nick" autocomplete="off" />
    </div>

    <section v-if="q.trim().length >= 2" class="section" aria-label="Resultados da busca">
      <p v-if="searching" class="muted small" role="status">Buscando…</p>
      <p v-else-if="!results.length" class="muted small">Ninguém com esse nick.</p>
      <ul v-else class="item-list">
        <li v-for="u in results" :key="u.id" class="item">
          <button class="item-link" @click="open(u.id)"><Avatar :name="u.name" :photo="u.photo" :size="44" /><span class="item-title">{{ u.name }}</span></button>
          <button class="btn btn--sm" :disabled="['outgoing', 'friend'].includes(friendsService.statusOf(u.id))" @click="onResult(u)">
            {{ ACTION[friendsService.statusOf(u.id)] }}
          </button>
        </li>
      </ul>
    </section>

    <template v-else>
      <section v-if="friends.incoming.length" class="section" aria-labelledby="fr-in">
        <h2 id="fr-in" class="section-title">Pedidos recebidos</h2>
        <ul class="item-list">
          <li v-for="u in friends.incoming" :key="u.id" class="item">
            <button class="item-link" @click="open(u.id)"><Avatar :name="u.name" :photo="u.photo" :size="44" /><span class="item-title">{{ u.name }}</span></button>
            <button class="btn btn--sm" @click="run(() => friendsService.accept(u.id), 'Agora vocês são amigos.')">Aceitar</button>
            <button class="btn btn--sm btn--ghost" @click="run(() => friendsService.remove(u.id), 'Pedido recusado.')">Recusar</button>
          </li>
        </ul>
      </section>

      <section class="section" aria-labelledby="fr-list">
        <h2 id="fr-list" class="section-title">Seus amigos</h2>
        <EmptyState v-if="!friends.friends.length" :icon="Users" title="Nenhum amigo ainda" text="Busque pelo nick ou adicione alguém pelo perfil." compact />
        <ul v-else class="item-list">
          <li v-for="u in friends.friends" :key="u.id" class="item">
            <button class="item-link" @click="open(u.id)"><Avatar :name="u.name" :photo="u.photo" :size="44" /><span class="item-title">{{ u.name }}</span></button>
            <button class="btn btn--sm btn--ghost" @click="run(() => friendsService.remove(u.id), 'Amizade desfeita.')">Remover</button>
          </li>
        </ul>
      </section>

      <section v-if="friends.outgoing.length" class="section" aria-labelledby="fr-out">
        <h2 id="fr-out" class="section-title"><UserPlus :size="16" aria-hidden="true" /> Pedidos enviados</h2>
        <ul class="item-list">
          <li v-for="u in friends.outgoing" :key="u.id" class="item">
            <button class="item-link" @click="open(u.id)"><Avatar :name="u.name" :photo="u.photo" :size="44" /><span class="item-title">{{ u.name }}</span></button>
            <button class="btn btn--sm btn--ghost" @click="run(() => friendsService.remove(u.id), 'Pedido cancelado.')">Cancelar</button>
          </li>
        </ul>
      </section>
    </template>
  </main>
</template>

<style scoped>
.search { position: relative; margin-bottom: var(--space-lg); }
.search-icon { position: absolute; left: var(--space-sm); top: 50%; translate: 0 -50%; color: var(--color-muted); }
.search-input { padding-left: 2.25rem; width: 100%; }
.section { display: grid; gap: var(--space-sm); margin-bottom: var(--space-xl); }
.section-title { display: flex; align-items: center; gap: var(--space-2xs); font-family: var(--font-mono); font-size: var(--text-xs); text-transform: uppercase; letter-spacing: 0.04em; color: var(--color-muted); }
.item-link { flex: 1; display: flex; align-items: center; gap: var(--space-sm); min-width: 0; text-align: left; background: none; border: 0; color: inherit; padding: 0; cursor: pointer; }
</style>
