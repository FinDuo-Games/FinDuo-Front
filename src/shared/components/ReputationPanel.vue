<script setup lang="ts">
import { computed } from 'vue'
import { Award, Flag, Star } from 'lucide-vue-next'
import Avatar from '@/shared/components/Avatar.vue'
import { REVIEW_CATEGORIES, REVIEW_LABEL, ME, type UserId } from '@/domain/types'
import { reputationService } from '@/services/reputation.service'
import { nameOf, photoOf } from '@/services/users.service'
import { timeAgo } from '@/domain/time'
import { clock } from '@/services/local/simulator'
import { confirmAction, feedback } from '@/shared/composables/feedback'

/** Reputação de um jogador: média, categorias, selos e comentários visíveis. No seu perfil, dá pra denunciar uma avaliação. */
const props = defineProps<{ userId: UserId }>()
const summary = computed(() => reputationService.summary(props.userId))
const badges = computed(() => reputationService.badges(props.userId))
const comments = computed(() => reputationService.comments(props.userId))
const mine = computed(() => props.userId === ME)
const received = computed(() => reputationService.reviewsOf(props.userId))
const demoCount = computed(() => received.value.filter((r) => r.demo).length)

async function report(id: string) {
  if (await confirmAction({ title: 'Denunciar essa avaliação?', body: 'Ela sai da sua média até a moderação (futura) analisar.', confirm: 'Denunciar' })) feedback(reputationService.report(id), 'Avaliação denunciada.')
}
</script>

<template>
  <section class="rep panel" aria-labelledby="rep-title">
    <div class="section-head">
      <h3 id="rep-title" class="section-title">Reputação</h3>
      <span v-if="demoCount" class="demo-tag">{{ demoCount }} de demonstração</span>
    </div>
    <p v-if="!summary.count" class="muted small">Sem avaliações ainda. Depois de jogar junto, dá pra avaliar.</p>
    <template v-else>
      <div class="score">
        <span class="big">{{ summary.overall.toFixed(1).replace('.', ',') }}</span>
        <Star :size="22" class="star" aria-hidden="true" />
        <span class="muted small">{{ summary.count }} {{ summary.count === 1 ? 'avaliação' : 'avaliações' }}</span>
      </div>
      <ul class="cats">
        <li v-for="c in REVIEW_CATEGORIES" :key="c">
          <span class="cat">{{ REVIEW_LABEL[c] }}</span>
          <span class="bar" role="meter" :aria-valuenow="summary.byCategory[c]" aria-valuemin="0" aria-valuemax="5" :aria-label="REVIEW_LABEL[c]"><span :style="{ width: `${summary.byCategory[c] * 20}%` }" /></span>
          <span class="val">{{ summary.byCategory[c].toFixed(1).replace('.', ',') }}</span>
        </li>
      </ul>
    </template>
    <ul v-if="badges.length" class="badges">
      <li v-for="b in badges" :key="b.id" class="badge" :title="b.text"><Award :size="14" aria-hidden="true" /> {{ b.label }}</li>
    </ul>
    <ul v-if="comments.shown.length" class="comments">
      <li v-for="r in comments.shown.slice(0, 4)" :key="r.id" class="comment">
        <Avatar :name="nameOf(r.fromId)" :photo="photoOf(r.fromId)" :size="28" />
        <span class="item-main">
          <span class="small">“{{ r.comment }}”</span>
          <span class="muted xsmall">{{ nameOf(r.fromId) }} · {{ r.experience.label }} · {{ timeAgo(r.at, clock.coarse) }} <span v-if="r.demo" class="demo-tag">demo</span></span>
        </span>
      </li>
    </ul>
    <p v-if="comments.hidden" class="hint">{{ comments.hidden }} {{ comments.hidden === 1 ? 'comentário negativo fica' : 'comentários negativos ficam' }} fora do perfil (só contam na média).</p>
    <details v-if="mine && received.length" class="manage">
      <summary class="link-btn small">Avaliações recebidas</summary>
      <ul class="item-list">
        <li v-for="r in received" :key="r.id" class="item">
          <span class="item-main">
            <span class="small">{{ nameOf(r.fromId) }} · {{ r.experience.label }}</span>
            <span class="muted xsmall">{{ r.reported ? 'Denunciada · fora da média' : r.comment || 'Sem comentário' }}</span>
          </span>
          <button v-if="!r.reported" class="icon-btn" :aria-label="`Denunciar avaliação de ${nameOf(r.fromId)}`" @click="report(r.id)"><Flag :size="15" aria-hidden="true" /></button>
        </li>
      </ul>
    </details>
  </section>
</template>

<style scoped>
.score { display: flex; align-items: center; gap: var(--space-xs); }
.big { font-size: var(--text-3xl); font-weight: 800; letter-spacing: -0.03em; }
.star { color: var(--color-undo); fill: var(--color-undo); }
.cats { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.cats li { display: grid; grid-template-columns: 9rem 1fr 2rem; align-items: center; gap: var(--space-xs); font-size: var(--text-xs); }
.cat { color: var(--color-text-2); }
.bar { height: 6px; border-radius: var(--radius-full); background: var(--color-surface-3); overflow: hidden; }
.bar span { display: block; height: 100%; border-radius: inherit; background: var(--gradient-brand); }
.val { text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
.badges { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
.badge { display: inline-flex; align-items: center; gap: 4px; padding: 3px 10px; border-radius: var(--radius-full); background: color-mix(in srgb, var(--color-undo) 16%, transparent); color: #fde68a; font-size: var(--text-xs); font-weight: 700; }
.comments { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-xs); }
.comment { display: flex; gap: var(--space-xs); align-items: flex-start; }
.manage summary { cursor: pointer; list-style: none; }
</style>
