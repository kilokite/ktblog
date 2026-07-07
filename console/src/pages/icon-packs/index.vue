<template>
  <div class="pa-4">
    <div class="mb-4">
      <div class="text-h6">图标包</div>
      <div class="text-caption text-medium-emphasis">从网络下载图标包，安装后可通过 /icon-packs/包名/文件名 访问</div>
    </div>

    <v-divider />

    <v-progress-linear v-if="loading" indeterminate class="mt-2" />

    <v-table v-else density="compact" class="mt-2">
      <thead>
        <tr>
          <th>包名</th>
          <th>状态</th>
          <th>图标数量</th>
          <th style="width: 220px">操作</th>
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
              size="small"
              color="primary"
              variant="text"
              prepend-icon="mdi-download"
              :loading="installing === pack.name"
              @click="install(pack.name)"
            >
              下载
            </v-btn>
            <template v-else>
              <v-btn
                size="small"
                variant="text"
                prepend-icon="mdi-eye-outline"
                @click="browse(pack.name)"
              >
                查看图标
              </v-btn>
              <v-btn
                size="small"
                variant="text"
                color="error"
                prepend-icon="mdi-delete-outline"
                :loading="removing === pack.name"
                @click="remove(pack.name)"
              >
                删除
              </v-btn>
            </template>
          </td>
        </tr>
        <tr v-if="!packs.length">
          <td colspan="4" class="text-center text-medium-emphasis py-4">暂无可用图标包</td>
        </tr>
      </tbody>
    </v-table>

    <div v-if="selectedUrl" class="text-caption text-medium-emphasis mt-4">
      已选图标：{{ selectedUrl }}
    </div>

    <IconSelector
      v-model="showSelector"
      :initial-pack="browsePack"
      :close-on-select="false"
      @select="onIconSelected"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { api } from '../../server'
import IconSelector, { type IconSelection } from '../../components/selector/IconSelector.vue'

type PackItem = {
  name: string
  url: string
  installed: boolean
  iconCount: number
}

const packs = ref<PackItem[]>([])
const loading = ref(true)
const installing = ref<string | null>(null)
const removing = ref<string | null>(null)
const showSelector = ref(false)
const browsePack = ref<string | undefined>()
const selectedUrl = ref<string | null>(null)

async function load() {
  loading.value = true
  const res = await api['icon-packs'].$get()
  if (res.ok) {
    packs.value = await res.json() as PackItem[]
  }
  loading.value = false
}

async function install(name: string) {
  installing.value = name
  const res = await api['icon-packs'][':name'].install.$post({ param: { name } })
  installing.value = null
  if (res.ok) {
    await load()
  } else {
    const data = await res.json().catch(() => ({})) as { error?: string }
    alert(data.error ?? '下载失败')
  }
}

async function remove(name: string) {
  if (!confirm(`确认删除图标包「${name}」？`)) return
  removing.value = name
  const res = await api['icon-packs'][':name'].$delete({ param: { name } })
  removing.value = null
  if (res.ok) {
    await load()
  } else {
    const data = await res.json().catch(() => ({})) as { error?: string }
    alert(data.error ?? '删除失败')
  }
}

function browse(name: string) {
  browsePack.value = name
  showSelector.value = true
}

function onIconSelected(icon: IconSelection) {
  selectedUrl.value = icon.url
}

onMounted(load)
</script>
