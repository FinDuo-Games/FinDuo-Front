<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, Plus, Search, Sparkles, X } from 'lucide-vue-next'
import { GAMES, customGameId, exactGame, gameById, gameLabel, gameShort, isCustomGame, searchGames } from '@/domain/games'
import type { GameProfile } from '@/stores/finduo'

/**
 * Escolha de jogos: busca livre (qualquer jogo, mesmo fora do catálogo) + populares em grade.
 * Passar do limite do plano emite `limit` pra quem usa abrir a oferta do Plus.
 */
const props = defineProps<{ modelValue: GameProfile[]; limit: number }>()
const emit = defineEmits<{ 'update:modelValue': [games: GameProfile[]]; limit: [] }>()

const games = computed(() => props.modelValue)
const full = computed(() => games.value.length >= props.limit)
const has = (id: string) => games.value.some((g) => g.game === id)
const hasLabel = (name: string) => games.value.some((g) => gameLabel(g.game).toLowerCase() === name.trim().toLowerCase())

function add(id: string): boolean {
  if (has(id)) return false
  if (full.value) { emit('limit'); return false }
  const g = gameById(id)
  const item: GameProfile = g
    ? { game: id, rank: g.ranks[Math.floor(g.ranks.length / 2)], role: g.roles[0] }
    : { game: id, rank: '', role: '' }
  emit('update:modelValue', [...games.value, item])
  return true
}
function remove(id: string) {
  emit('update:modelValue', games.value.filter((g) => g.game !== id))
}
function toggle(id: string) {
  if (has(id)) remove(id)
  else add(id)
}

/* busca livre */
const query = ref('')
const focused = ref(false)
const clean = computed(() => query.value.trim().replace(/\s+/g, ' '))
const matches = computed(() => searchGames(clean.value).slice(0, 5))
const exact = computed(() => exactGame(clean.value))
const canAddCustom = computed(() => clean.value.length >= 2 && !exact.value && !hasLabel(clean.value))
const open = computed(() => focused.value && clean.value.length > 0)

function pick(id: string) {
  if (add(id)) query.value = ''
}
function submit() {
  if (!clean.value) return
  if (exact.value) return pick(exact.value.id)
  if (matches.value.length === 1) return pick(matches.value[0].id)
  if (canAddCustom.value) pick(customGameId(clean.value))
}
</script>

<template>
  <div class="picker">
    <div class="head">
      <span class="count"><strong>{{ games.length }}</strong> de {{ limit === Infinity ? '∞' : limit }}</span>
      <button v-if="limit !== Infinity" type="button" class="plus-link" @click="emit('limit')">
        <Sparkles :size="14" aria-hidden="true" /> Mais jogos com Plus
      </button>
    </div>

    <!-- busca -->
    <div class="search">
      <Search :size="18" class="search-icon" aria-hidden="true" />
      <input
        v-model="query"
        class="input search-input"
        type="text"
        maxlength="40"
        placeholder="Digite qualquer jogo"
        aria-label="Buscar ou digitar um jogo"
        autocomplete="off"
        role="combobox"
        :aria-expanded="open"
        aria-controls="game-suggestions"
        @focus="focused = true"
        @blur="focused = false"
        @keydown.enter.prevent="submit"
      />
      <ul v-if="open" id="game-suggestions" class="suggestions" role="listbox">
        <li v-for="g in matches" :key="g.id">
          <button type="button" class="sugg" :disabled="has(g.id)" @mousedown.prevent="pick(g.id)">
            <span class="sugg-short">{{ g.short }}</span>
            <span class="sugg-name">{{ g.name }}</span>
            <Check v-if="has(g.id)" :size="16" class="sugg-check" aria-hidden="true" />
          </button>
        </li>
        <li v-if="canAddCustom">
          <button type="button" class="sugg sugg--add" @mousedown.prevent="pick(customGameId(clean))">
            <Plus :size="16" aria-hidden="true" />
            <span class="sugg-name">Adicionar “{{ clean }}”</span>
          </button>
        </li>
        <li v-if="!matches.length && !canAddCustom" class="sugg-empty">
          {{ hasLabel(clean) ? 'Esse jogo já está na sua lista.' : 'Digite pelo menos 2 letras.' }}
        </li>
      </ul>
    </div>

    <!-- populares -->
    <p class="section-title">Populares</p>
    <ul class="grid">
      <li v-for="g in GAMES" :key="g.id">
        <button
          type="button" class="tile" :class="{ on: has(g.id), locked: !has(g.id) && full }"
          :aria-pressed="has(g.id)" @click="toggle(g.id)"
        >
          <span class="tile-short">{{ g.short }}</span>
          <span class="tile-name">{{ g.name }}</span>
          <span v-if="has(g.id)" class="tile-check"><Check :size="14" :stroke-width="3" aria-hidden="true" /></span>
        </button>
      </li>
    </ul>

    <!-- escolhidos -->
    <div v-if="games.length" class="chosen">
      <p class="section-title">Seu elo e função</p>
      <div v-for="g in games" :key="g.game" class="row">
        <div class="row-head">
          <span class="g-badge">{{ gameShort(g.game) }}</span>
          <span class="row-name">{{ gameLabel(g.game) }}</span>
          <button type="button" class="icon-btn row-remove" :aria-label="`Tirar ${gameLabel(g.game)}`" @click="remove(g.game)">
            <X :size="18" aria-hidden="true" />
          </button>
        </div>
        <div class="pair">
          <template v-if="!isCustomGame(g.game)">
            <select v-model="g.rank" class="input" :aria-label="`Elo em ${gameLabel(g.game)}`">
              <option v-for="r in gameById(g.game)?.ranks" :key="r">{{ r }}</option>
            </select>
            <select v-model="g.role" class="input" :aria-label="`Função em ${gameLabel(g.game)}`">
              <option v-for="r in gameById(g.game)?.roles" :key="r">{{ r }}</option>
            </select>
          </template>
          <template v-else>
            <input v-model="g.rank" class="input" maxlength="30" placeholder="Elo (opcional)" :aria-label="`Elo em ${gameLabel(g.game)}`" />
            <input v-model="g.role" class="input" maxlength="30" placeholder="Função (opcional)" :aria-label="`Função em ${gameLabel(g.game)}`" />
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.picker { display: grid; gap: var(--space-md); }
.head { display: flex; justify-content: space-between; align-items: center; font-size: var(--text-sm); color: var(--color-text-2); }
.plus-link { display: inline-flex; align-items: center; gap: 4px; background: none; border: 0; padding: 0; color: var(--color-brand-2); font-weight: 600; font-size: var(--text-sm); cursor: pointer; }

.search { position: relative; }
.search-icon { position: absolute; left: 0.9rem; top: 50%; translate: 0 -50%; color: var(--color-muted); pointer-events: none; }
.search-input { padding-left: 2.6rem; }
.suggestions {
  position: absolute; z-index: 10; left: 0; right: 0; top: calc(100% + 6px);
  list-style: none; margin: 0; padding: 6px;
  border-radius: var(--radius-lg); background: var(--color-surface-2);
  box-shadow: 0 16px 40px rgb(0 0 0 / 0.6);
}
.sugg {
  width: 100%; display: flex; align-items: center; gap: var(--space-sm);
  padding: var(--space-sm); border: 0; border-radius: var(--radius-btn);
  background: transparent; color: var(--color-text); text-align: left; cursor: pointer;
}
.sugg:hover:not(:disabled) { background: var(--color-surface-3); }
.sugg:disabled { opacity: 0.5; cursor: default; }
.sugg-short { flex: none; width: 2.25rem; font-size: var(--text-xs); font-weight: 800; color: var(--color-brand-2); }
.sugg-name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.sugg-check { color: var(--color-brand-2); }
.sugg--add { color: var(--color-brand-2); font-weight: 600; }
.sugg-empty { padding: var(--space-sm); color: var(--color-muted); font-size: var(--text-sm); }

.grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-xs); }
.tile {
  position: relative; width: 100%; min-height: 4.25rem;
  display: grid; align-content: center; justify-items: start; gap: 2px;
  padding: var(--space-sm) var(--space-md);
  border: 1.5px solid var(--color-line-strong); border-radius: var(--radius-btn);
  background: var(--color-surface); color: var(--color-text); text-align: left; cursor: pointer;
  transition: border-color var(--dur-micro), background-color var(--dur-micro), opacity var(--dur-micro);
}
.tile:hover { border-color: var(--color-muted); }
.tile.on { border-color: var(--color-brand); background: color-mix(in srgb, var(--color-brand) 16%, var(--color-surface)); }
.tile.locked { opacity: 0.45; }
.tile-short { font-size: var(--text-xs); font-weight: 800; color: var(--color-brand-2); letter-spacing: 0.04em; }
.tile-name { font-weight: 600; font-size: var(--text-sm); line-height: 1.25; }
.tile-check { position: absolute; top: 8px; right: 8px; width: 1.25rem; height: 1.25rem; display: grid; place-items: center; border-radius: 50%; background: var(--color-brand); color: var(--color-on-brand); }

.chosen { display: grid; gap: var(--space-sm); }
.row { display: grid; gap: var(--space-sm); padding: var(--space-md); border-radius: var(--radius-lg); background: var(--color-surface); }
.row-head { display: flex; align-items: center; gap: var(--space-sm); }
.g-badge { flex: none; min-width: 2.5rem; height: 2rem; padding: 0 6px; display: grid; place-items: center; border-radius: var(--radius-btn); background: color-mix(in srgb, var(--color-brand) 22%, var(--color-surface-2)); color: var(--color-brand-2); font-size: var(--text-xs); font-weight: 800; }
.row-name { flex: 1; min-width: 0; font-weight: 600; overflow-wrap: anywhere; }
.row-remove { width: 2.25rem; height: 2.25rem; color: var(--color-muted); }
.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-xs); }
</style>
