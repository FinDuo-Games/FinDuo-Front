<script setup lang="ts">
import { ref, watch } from 'vue'
import { Repeat2 } from 'lucide-vue-next'
import Sheet from '@/shared/components/Sheet.vue'
import Avatar from '@/shared/components/Avatar.vue'
import { feedService } from '@/services/feed.service'
import { messagesService } from '@/services/messages.service'
import { feedback } from '@/shared/composables/feedback'

/** Compartilhar dentro do FinDuo: repostar no feed ou mandar numa conversa. */
const props = defineProps<{ open: boolean; postId: string }>()
const emit = defineEmits<{ close: [] }>()
const text = ref('')
watch(() => props.open, (o) => { if (o) text.value = '' })

function repost() {
  if (feedback(feedService.repost(props.postId, text.value), 'Compartilhado no seu feed.')) emit('close')
}
function sendTo(convId: string) {
  const post = feedService.get(props.postId)
  if (!post) return
  if (feedback(messagesService.send(convId, { kind: 'post', text: post.text.slice(0, 80) || 'Publicação', ref: post.id }), 'Enviado na conversa.')) {
    feedService.countShare(post.id)
    emit('close')
  }
}
</script>

<template>
  <Sheet :open="open" title="Compartilhar" @close="emit('close')">
    <div class="form">
      <label class="field">
        <span>Comentário (opcional)</span>
        <input v-model="text" class="input" maxlength="500" placeholder="Fala algo sobre o post" />
      </label>
      <button class="btn btn--block" @click="repost"><Repeat2 :size="18" aria-hidden="true" /> Repostar no meu feed</button>
      <div v-if="messagesService.list().length" class="section">
        <h3 class="section-title">Mandar numa conversa</h3>
        <ul class="item-list">
          <li v-for="c in messagesService.list()" :key="c.id" class="item">
            <Avatar :name="messagesService.peerOf(c)?.name ?? ''" :photo="messagesService.peerOf(c)?.photo" :size="40" />
            <span class="item-main"><span class="item-title">{{ messagesService.peerOf(c)?.name }}</span></span>
            <button class="btn btn--ghost btn--sm" @click="sendTo(c.id)">Enviar</button>
          </li>
        </ul>
      </div>
    </div>
  </Sheet>
</template>
