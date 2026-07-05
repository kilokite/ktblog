<template>
  <div class="d-flex align-center justify-space-between">
    <div>
      <div class="text-subtitle-2">{{ title }}</div>
      <div v-if="subtitle" class="text-caption text-medium-emphasis">{{ subtitle }}</div>
    </div>
    <v-btn variant="text" color="primary" size="small" @click="add">
      <v-icon start>mdi-plus</v-icon>
      添加
    </v-btn>
  </div>

  <div v-if="!links.length" class="text-center text-caption text-medium-emphasis py-6">
    暂无{{ title }}，点击右上角“添加”创建
  </div>

  <draggable :model-value="links" item-key="_idx" handle=".drag-handle" class="mt-1" @update:model-value="emitLinks">
    <template #item="{ index }">
      <div class="d-flex align-center ga-2 py-1">
        <v-icon class="drag-handle text-medium-emphasis" size="small" style="cursor: grab">mdi-drag-vertical</v-icon>
        <v-text-field v-model="links[index]!.label" label="文案" density="compact" hide-details />
        <v-text-field v-model="links[index]!.href" label="链接" density="compact" hide-details />
        <v-btn icon variant="text" size="small" @click="remove(index)">
          <v-icon size="small">mdi-delete-outline</v-icon>
        </v-btn>
      </div>
    </template>
  </draggable>
</template>

<script setup lang="ts">
import draggable from 'vuedraggable'

interface SiteLink {
  label: string
  href: string
}

const props = defineProps<{
  links: SiteLink[]
  title: string
  subtitle?: string
}>()

const emit = defineEmits<{ (e: 'update:links', value: SiteLink[]): void }>()

function emitLinks(value: SiteLink[]) {
  emit('update:links', value)
}

function add() {
  emitLinks([...props.links, { label: '', href: '' }])
}

function remove(index: number) {
  emitLinks(props.links.filter((_, i) => i !== index))
}
</script>
