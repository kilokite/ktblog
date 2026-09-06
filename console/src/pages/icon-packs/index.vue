<template>
  <div class="pa-4">
    <div class="mb-4">
      <div class="text-h6">图标包</div>
      <div class="text-caption text-medium-emphasis">从网络下载图标包，供站点内选择图标使用</div>
    </div>

    <v-divider />

    <v-progress-linear v-if="loading" indeterminate class="mt-2" />

    <v-table v-else density="compact">
      <thead>
        <tr>
          <th>包名</th>
          <th>状态</th>
          <th>图标数量</th>
          <th style="width: 160px">操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="pack in paged" :key="pack.name">
          <td>{{ pack.name }}</td>
          <td>
            <v-chip :color="pack.installed ? 'success' : 'default'" size="small" variant="tonal">
              {{ pack.installed ? '已安装' : '未安装' }}
            </v-chip>
          </td>
          <td>{{ pack.installed ? pack.iconCount : '—' }}</td>
          <td>
            <v-btn
              v-if="!pack.installed"
              icon="mdi-download"
              size="small"
              variant="text"
              color="primary"
              :loading="installing === pack.name"
              @click="install(pack)"
            />
            <template v-else>
              <v-btn icon="mdi-eye" size="small" variant="text" @click="preview(pack)" />
              <v-btn
                icon="mdi-refresh"
                size="small"
                variant="text"
                :loading="installing === pack.name"
                @click="install(pack)"
              />
              <v-btn icon="mdi-delete" size="small" variant="text" color="error" @click="remove(pack)" />
            </template>
          </td>
        </tr>
        <tr v-if="!packs.length">
          <td colspan="4" class="text-center text-medium-emphasis py-4">暂无可用图标包</td>
        </tr>
      </tbody>
    </v-table>

    <div v-if="!loading && totalPages > 1" class="d-flex justify-center mt-4">
      <v-pagination v-model="page" :length="totalPages" density="compact" />
    </div>

    <IconSelector v-model="showSelector" :pack="previewPack" />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { toast } from 'vue-sonner'
import IconSelector from '../../components/selector/IconSelector.vue'
import { useClientPage } from '../../composables/useClientPage'
import { confirmDialog } from '../../composables/useConfirm'
import { api } from '../../server'

type PackItem = {
  name: string
  installed: boolean
  iconCount: number
}

const packs = ref<PackItem[]>([])
const { page, totalPages, paged } = useClientPage(packs)
const loading = ref(true)
const installing = ref<string | null>(null)

const showSelector = ref(false)
const previewPack = ref<string | undefined>(undefined)

async function load() {
  loading.value = true
  const res = await api['icon-packs'].$get()
  if (res.ok) {
    packs.value = await res.json()
  }
  loading.value = false
}

async function install(pack: PackItem) {
  installing.value = pack.name
  const res = await api['icon-packs'][':name'].install.$post({ param: { name: pack.name } })
  if (res.ok) {
    const data = await res.json()
    toast.success(`「${pack.name}」安装完成，共 ${'iconCount' in data ? data.iconCount : 0} 个图标`)
    await load()
  } else {
    toast.error(`「${pack.name}」安装失败`)
  }
  installing.value = null
}

async function remove(pack: PackItem) {
  const ok = await confirmDialog({
    title: '确认删除',
    message: `确认删除图标包「${pack.name}」？`,
    confirmText: '删除',
    confirmColor: 'error',
  })
  if (!ok) return
  const res = await api['icon-packs'][':name'].$delete({ param: { name: pack.name } })
  if (res.ok) {
    toast.success(`「${pack.name}」已删除`)
    await load()
  } else {
    toast.error(`「${pack.name}」删除失败`)
  }
}

function preview(pack: PackItem) {
  previewPack.value = pack.name
  showSelector.value = true
}

onMounted(load)
</script>
