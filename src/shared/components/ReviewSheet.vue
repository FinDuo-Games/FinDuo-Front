<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { Star } from 'lucide-vue-next'
import Sheet from '@/shared/components/Sheet.vue'
import { REVIEW_CATEGORIES, REVIEW_LABEL, type ReviewCategory, type UserId } from '@/domain/types'
import { reputationService } from '@/services/reputation.service'
import { nameOf } from '@/services/users.service'
import { feedback } from '@/shared/composables/feedback'

/** Avaliar um parceiro depois de jogar junto. A regra (experiência, sem duplicar) vem do serviço. */
const props = defineProps<{ open: boolean; userId: UserId }>()
const emit = defineEmits<{ close: [] }>()

const scores = reactive<Record<ReviewCategory, number>>({ comunicacao: 0, equipe: 0, respeito: 0, compromisso: 0, comportamento: 0 })
const comment = ref('')
const allowed = computed(() => reputationService.canReview(props.userId))
watch(() => props.open, (o) => {
  if (!o) return
  for (const c of REVIEW_CATEGORIES) scores[c] = 0
  comment.value = ''
})
const complete = computed(() => REVIEW_CATEGORIES.every((c) => scores[c] > 0))

function submit() {
  if (feedback(reputationService.submit(props.userId, { ...scores }, comment.value), `Avaliação de ${nameOf(props.userId)} enviada.`)) emit('close')
}
</script>

<template>
  <Sheet :open="open" :title="`Avaliar ${nameOf(userId)}`" :subtitle="allowed.ok ? `Experiência: ${allowed.value.label}` : undefined" @close="emit('close')">
    <p v-if="!allowed.ok" class="notice">{{ allowed.error }}</p>
    <template v-else>
      <div class="cats">
        <div v-for="c in REVIEW_CATEGORIES" :key="c" class="cat">
          <span class="cat-name">{{ REVIEW_LABEL[c] }}</span>
          <span class="stars" role="radiogroup" :aria-label="REVIEW_LABEL[c]">
            <button
              v-for="n in 5" :key="n" type="button" role="radio" class="star" :aria-checked="scores[c] === n" :aria-label="`${n} de 5`"
              :class="{ on: scores[c] >= n }" @click="scores[c] = n"
            ><Star :size="22" aria-hidden="true" /></button>
          </span>
        </div>
      </div>
      <label class="field">
        <span>Comentário (opcional)</span>
        <textarea v-model="comment" class="input" maxlength="280" placeholder="Como foi jogar junto?" />
        <span class="hint">Comentários de avaliações baixas não aparecem no perfil, só contam na média.</span>
      </label>
      <button class="btn btn--block btn--lg" :disabled="!complete" @click="submit">Enviar avaliação</button>
    </template>
  </Sheet>
</template>

<style scoped>
.cats { display: grid; gap: var(--space-sm); }
.cat { display: flex; align-items: center; justify-content: space-between; gap: var(--space-sm); flex-wrap: wrap; }
.cat-name { font-weight: 500; font-size: var(--text-sm); }
.stars { display: flex; gap: 2px; }
.star { width: 2.25rem; height: 2.25rem; display: grid; place-items: center; border: 0; background: none; color: var(--color-surface-3); cursor: pointer; border-radius: var(--radius-sm); transition: transform var(--dur-micro) var(--ease-spring), color var(--dur-micro); }
.star.on { color: var(--color-undo); }
.star.on svg { fill: currentColor; }
.star:active { transform: scale(0.85); }
</style>
