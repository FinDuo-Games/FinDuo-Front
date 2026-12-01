<script setup lang="ts">
import { RefreshCw, WifiOff, X } from 'lucide-vue-next'
import { ref } from 'vue'
import { appStatus, applyUpdate } from '@/app/pwa'

/** Avisos do app: sem conexão e versão nova pronta. */
const hideOffline = ref(false)
</script>

<template>
  <div v-if="appStatus.needRefresh" class="top-notice" role="status">
    <RefreshCw :size="16" aria-hidden="true" />
    <p>Tem uma versão nova do FinDuo.</p>
    <button class="btn btn--sm" @click="applyUpdate">Atualizar</button>
    <button class="icon-btn" aria-label="Agora não" @click="appStatus.needRefresh = false"><X :size="16" aria-hidden="true" /></button>
  </div>
  <div v-else-if="appStatus.offline && !hideOffline" class="top-notice" role="status">
    <WifiOff :size="16" aria-hidden="true" />
    <p>Sem conexão. O app continua funcionando com os dados deste aparelho.</p>
    <button class="icon-btn" aria-label="Fechar aviso" @click="hideOffline = true"><X :size="16" aria-hidden="true" /></button>
  </div>
</template>
