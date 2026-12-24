<template>
  <v-dialog :model-value="state.open" max-width="420" @update:model-value="onModelChange">
    <v-card :title="state.title">
      <v-card-text class="text-body-2">{{ state.message }}</v-card-text>
      <v-divider />
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="resolve(false)">{{ state.cancelText }}</v-btn>
        <v-btn :color="state.confirmColor" variant="flat" @click="resolve(true)">
          {{ state.confirmText }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { useConfirmState } from '../composables/useConfirm'

const { state, resolve } = useConfirmState()

function onModelChange(open: boolean) {
  if (!open) resolve(false)
}
</script>
