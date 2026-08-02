<template>
  <div class="pa-4">
    <div class="mb-4">
      <div class="text-h6">后台设置</div>
      <div class="text-caption text-medium-emphasis">服务端运行状态的管理与维护</div>
    </div>

    <v-divider />

    <div class="mt-2" style="max-width: 880px">
      <v-tabs v-model="tab" color="primary" density="comfortable">
        <v-tab value="cache" prepend-icon="mdi-database-outline">缓存</v-tab>
        <v-tab value="image-bed" prepend-icon="mdi-image-multiple-outline">图床</v-tab>
      </v-tabs>

      <v-divider class="mb-6" />

      <v-window v-model="tab">
        <!-- 缓存 -->
        <v-window-item value="cache">
          <div class="d-flex align-center justify-space-between">
            <div>
              <div class="text-subtitle-2">内存缓存</div>
              <div class="text-caption text-medium-emphasis">
                服务端进程内的 KV 缓存，按命名空间隔离；清除后下次访问会重新加载
              </div>
            </div>
            <div>
              <v-btn
                variant="text"
                size="small"
                prepend-icon="mdi-refresh"
                :loading="loading"
                @click="load"
              >
                刷新
              </v-btn>
              <v-btn
                variant="text"
                size="small"
                color="error"
                prepend-icon="mdi-delete-sweep-outline"
                :disabled="!namespaces.length"
                @click="clearCache()"
              >
                清除全部
              </v-btn>
            </div>
          </div>

          <v-progress-linear v-if="loading" indeterminate class="mt-2" />

          <v-table v-else density="compact" class="mt-2">
            <thead>
              <tr>
                <th>命名空间</th>
                <th>条目数</th>
                <th style="width: 100px">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="ns in namespaces" :key="ns.name">
                <td>{{ ns.name }}</td>
                <td>{{ ns.entries }}</td>
                <td>
                  <v-btn
                    icon="mdi-delete-outline"
                    size="small"
                    variant="text"
                    color="error"
                    :disabled="!ns.entries"
                    @click="clearCache(ns.name)"
                  />
                </td>
              </tr>
              <tr v-if="!namespaces.length">
                <td colspan="3" class="text-center text-medium-emphasis py-4">暂无缓存命名空间</td>
              </tr>
            </tbody>
          </v-table>
        </v-window-item>

        <!-- 图床（阿里云 OSS） -->
        <v-window-item value="image-bed">
          <div style="max-width: 640px">
            <div class="text-subtitle-2 mb-1">连接信息</div>
            <div class="text-caption text-medium-emphasis mb-4">
              阿里云 OSS 的访问凭据与存储位置
            </div>
            <v-text-field
              v-model="ossConfig.region"
              label="Region"
              placeholder="oss-cn-hangzhou"
              density="comfortable"
            />
            <v-text-field v-model="ossConfig.bucket" label="Bucket" density="comfortable" />
            <v-text-field
              v-model="ossConfig.accessKeyId"
              label="AccessKey ID"
              density="comfortable"
            />
            <v-text-field
              v-model="ossConfig.accessKeySecret"
              label="AccessKey Secret"
              type="password"
              density="comfortable"
            />

            <v-divider class="my-4" />

            <div class="text-subtitle-2 mb-1">路径与出口</div>
            <div class="text-caption text-medium-emphasis mb-4">
              对象存储路径前缀，以及对外访问 URL 的自定义前缀（如 CDN 域名）；
              前缀留空时使用 OSS 默认公网地址
            </div>
            <v-text-field
              v-model="ossConfig.pathPrefix"
              label="路径前缀"
              placeholder="blog"
              density="comfortable"
            />
            <v-text-field
              v-model="ossConfig.customUrlPrefix"
              label="自定义 URL 前缀"
              placeholder="https://cdn.example.com"
              density="comfortable"
            />

            <v-btn color="primary" :loading="savingOssConfig" @click="saveOssConfig">
              保存配置
            </v-btn>
          </div>
        </v-window-item>
      </v-window>
    </div>

    <v-snackbar v-model="snackbar" :color="snackbarColor" timeout="3000">
      {{ snackbarText }}
    </v-snackbar>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { api } from '../server'

const tab = ref('cache')

const namespaces = ref<{ name: string; entries: number }[]>([])
const loading = ref(true)

const snackbar = ref(false)
const snackbarText = ref('')
const snackbarColor = ref('success')

function notify(text: string, color = 'success') {
  snackbarText.value = text
  snackbarColor.value = color
  snackbar.value = true
}

const ossConfig = ref({
  region: '',
  bucket: '',
  accessKeyId: '',
  accessKeySecret: '',
  pathPrefix: '',
  customUrlPrefix: '',
})
const savingOssConfig = ref(false)

async function loadOssConfig() {
  const res = await api.images.config.$get()
  if (res.ok) ossConfig.value = { ...ossConfig.value, ...(await res.json()) }
}

async function saveOssConfig() {
  savingOssConfig.value = true
  const res = await api.images.config.$put({ json: ossConfig.value })
  savingOssConfig.value = false
  if (res.ok) {
    ossConfig.value = { ...ossConfig.value, ...(await res.json()) }
    notify('图床配置已保存')
  } else {
    notify('图床配置保存失败', 'error')
  }
}

async function load() {
  loading.value = true
  const res = await api.admin.cache.$get()
  if (res.ok) {
    const stats = await res.json()
    namespaces.value = Object.entries(stats).map(([name, entries]) => ({ name, entries }))
  } else {
    notify('缓存信息加载失败', 'error')
  }
  loading.value = false
}

/**
 * 清除服务端内存缓存。
 * @param namespace 命名空间；不传时清除全部
 */
async function clearCache(namespace?: string) {
  const res = namespace
    ? await api.admin.cache[':namespace'].$delete({ param: { namespace } })
    : await api.admin.cache.$delete()
  if (res.ok) {
    notify(namespace ? `已清除缓存「${namespace}」` : '已清除全部缓存')
    await load()
  } else {
    notify('清除失败', 'error')
  }
}

onMounted(() => {
  load()
  loadOssConfig()
})
</script>
