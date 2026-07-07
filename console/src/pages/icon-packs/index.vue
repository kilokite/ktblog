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
        <tr v-for="pack in packs" :key="pack.name">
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

    <IconSelector v-model="showSelector" :pack="previewPack" />

    <v-snackbar v-model="snackbar" :color="snackbarColor" timeout="3000">
      {{ snackbarText }}
    </v-snackbar>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { api } from '../../server'
import IconSelector from '../../components/selector/IconSelector.vue'

type PackItem = {
  name: string
  installed: boolean
  iconCount: number
}

const packs = ref<PackItem[]>([])
const loading = ref(true)
const installing = ref<string | null>(null)

const showSelector = ref(false)
const previewPack = ref<string | undefined>(undefined)

const snackbar = ref(false)
const snackbarText = ref('')
const snackbarColor = ref('success')

function notify(text: string, color = 'success') {
  snackbarText.value = text
  snackbarColor.value = color
  snackbar.value = true
}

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
    notify(`「${pack.name}」安装完成，共 ${'iconCount' in data ? data.iconCount : 0} 个图标`)
    await load()
  } else {
    notify(`「${pack.name}」安装失败`, 'error')
  }
  installing.value = null
}

async function remove(pack: PackItem) {
  if (!confirm(`确认删除图标包「${pack.name}」？`)) return
  const res = await api['icon-packs'][':name'].$delete({ param: { name: pack.name } })
  if (res.ok) {
    notify(`「${pack.name}」已删除`)
    await load()
  } else {
    notify(`「${pack.name}」删除失败`, 'error')
  }
}

function preview(pack: PackItem) {
  previewPack.value = pack.name
  showSelector.value = true
}

onMounted(load)
</script>
