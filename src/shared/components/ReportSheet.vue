<script setup lang="ts">
import { hasApi } from '@/services/http'
import { ref, watch } from 'vue'
import { ShieldAlert } from 'lucide-vue-next'
import Sheet from '@/shared/components/Sheet.vue'
import { REPORT_REASONS } from '@/domain/privacy'
import type { ReportTarget } from '@/domain/types'
import { privacyService } from '@/services/privacy.service'
import { feedback } from '@/shared/composables/feedback'

/** Denúncia de perfil, mensagem, publicação, comentário, comunidade, avaliação ou time. */
const props = defineProps<{ open: boolean; target: ReportTarget; targetId: string; label: string; context?: string }>()
const emit = defineEmits<{ close: []; sent: [] }>()
const reason = ref('')
const details = ref('')
watch(() => props.open, (o) => { if (o) { reason.value = ''; details.value = '' } })

function send() {
  if (feedback(privacyService.report(props.target, props.targetId, reason.value, details.value, props.context), hasApi ? 'Denúncia enviada pra moderação.' : 'Denúncia registrada neste aparelho.')) {
    emit('sent')
    emit('close')
  }
}
</script>

<template>
  <Sheet :open="open" :title="`Denunciar ${label}`" @close="emit('close')">
    <p class="notice"><ShieldAlert :size="16" aria-hidden="true" /> A denúncia fica salva aqui. A análise por uma equipe de moderação chega junto com o servidor.</p>
    <fieldset class="reasons">
      <legend class="label">Motivo</legend>
      <div class="chips">
        <button v-for="r in REPORT_REASONS" :key="r" type="button" class="chip" :aria-pressed="reason === r" @click="reason = r">{{ r }}</button>
      </div>
    </fieldset>
    <label class="field">
      <span>Detalhes (opcional)</span>
      <textarea v-model="details" class="input" maxlength="500" placeholder="O que aconteceu?" />
    </label>
    <button class="btn btn--block btn--lg" :disabled="!reason" @click="send">Enviar denúncia</button>
  </Sheet>
</template>

<style scoped>
.reasons { border: 0; margin: 0; padding: 0; min-width: 0; }
.reasons legend { margin-bottom: var(--space-xs); padding: 0; }
</style>
