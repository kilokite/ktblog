<template>
  <div class="console-page">
    <div class="console-page-header">
      <div>
        <div class="console-page-title">图标包</div>
        <div class="console-page-subtitle">从网络下载并管理图标包，供个人页、友链和站点设置选取图标</div>
      </div>
      <v-btn variant="text" size="small" prepend-icon="mdi-refresh" :loading="loading" @click="load">
        刷新
      </v-btn>
    </div>

    <v-divider />

    <v-progress-linear v-if="loading" indeterminate class="mt-1" />

    <v-table v-else density="comfortable" class="console-table">
      <thead>
        <tr>
          <th>包名</th>
          <th style="width: 120px">状态</th>
          <th style="width: 120px">图标数量</th>
          <th style="width: 160px">操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="pack in paged" :key="pack.name">
          <td class="font-weight-medium">{{ pack.name }}</td>
          <td>
            <v-chip :color="pack.installed ? 'success' : undefined" size="small" variant="tonal">
              {{ pack.installed ? '已安装' : '未安装' }}
            </v-chip>
          </td>
          <td class="tabular-nums">{{ pack.installed ? pack.iconCount.toLocaleString('zh-CN') : '—' }}</td>
          <td>
            <div class="d-flex align-center">
              <v-tooltip v-if="!pack.installed" text="下载安装图标包" location="top">
                <template #activator="{ props: tip }">
                  <v-btn
                    v-bind="tip"
                    icon="mdi-download-outline"
                    size="small"
                    variant="text"
                    color="primary"
                    :loading="installing === pack.name"
                    @click="install(pack)"
                  />
                </template>
              </v-tooltip>

              <template v-else>
                <v-tooltip text="预览包内图标" location="top">
                  <template #activator="{ props: tip }">
                    <v-btn
                      v-bind="tip"
                      icon="mdi-eye-outline"
                      size="small"
                      variant="text"
                      @click="preview(pack)"
                    />
                  </template>
                </v-tooltip>

                <v-tooltip text="重新下载更新" location="top">
                  <template #activator="{ props: tip }">
                    <v-btn
                      v-bind="tip"
                      icon="mdi-refresh"
                      size="small"
                      variant="text"
                      :loading="installing === pack.name"
                      @click="install(pack)"
                    />
                  </template>
                </v-tooltip>

                <v-tooltip text="删除图标包" location="top">
                  <template #activator="{ props: tip }">
                    <v-btn
                      v-bind="tip"
                      icon="mdi-delete-outline"
                      size="small"
                      variant="text"
                      color="error"
                      @click="remove(pack)"
                    />
                  </template>
                </v-tooltip>
              </template>
            </div>
          </td>
        </tr>
        <tr v-if="!packs.length">
          <td colspan="4" class="text-center text-medium-emphasis py-8">暂无可用图标包</td>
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
import { onMounted, ref } from 'vue'
import { toast } from 'vue-sonner'
import IconSelector from '../../components/selector/IconSelector.vue'
import { useClientPage } from '../../composables/useClientPage'
import { confirmDialog } from '../../composables/useConfirm'
import { extractErrorMessage } from '../../lib/format'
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
  try {
    const res = await api['icon-packs'].$get()
    if (res.ok) packs.value = await res.json()
    else toast.error(await extractErrorMessage(res, '图标包列表加载失败'))
  } catch {
    toast.error('网络异常，加载失败')
  } finally {
    loading.value = false
  }
}

async function install(pack: PackItem) {
  installing.value = pack.name
  try {
    const res = await api['icon-packs'][':name'].install.$post({ param: { name: pack.name } })
    if (res.ok) {
      const data = await res.json()
      toast.success(`「${pack.name}」安装完成，共 ${'iconCount' in data ? data.iconCount : 0} 个图标`)
      await load()
    } else {
      toast.error(await extractErrorMessage(res, `「${pack.name}」安装失败`))
    }
  } catch {
    toast.error('网络异常，安装失败')
  } finally {
    installing.value = null
  }
}

async function remove(pack: PackItem) {
  const ok = await confirmDialog({
    title: '确认删除',
    message: `确认删除图标包「${pack.name}」？`,
    confirmText: '删除',
    confirmColor: 'error',
  })
  if (!ok) return
  try {
    const res = await api['icon-packs'][':name'].$delete({ param: { name: pack.name } })
    if (res.ok) {
      toast.success(`「${pack.name}」已删除`)
      await load()
    } else {
      toast.error(await extractErrorMessage(res, `「${pack.name}」删除失败`))
    }
  } catch {
    toast.error('网络异常，删除失败')
  }
}

function preview(pack: PackItem) {
  previewPack.value = pack.name
  showSelector.value = true
}

onMounted(load)
</script>

<style scoped>
.tabular-nums {
  font-variant-numeric: tabular-nums;
}
</style>
