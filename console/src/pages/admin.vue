<template>
  <div class="console-page">
    <div class="console-page-header">
      <div>
        <div class="console-page-title">后台设置</div>
        <div class="console-page-subtitle">服务端缓存、图床配置与密码修改</div>
      </div>
    </div>

    <v-divider />

    <div class="mt-2">
      <v-tabs v-model="tab" color="primary" density="comfortable">
        <v-tab value="cache" prepend-icon="mdi-database-outline">缓存</v-tab>
        <v-tab value="image-bed" prepend-icon="mdi-image-multiple-outline">图床</v-tab>
        <v-tab value="password" prepend-icon="mdi-key-outline">修改密码</v-tab>
      </v-tabs>

      <v-divider class="mb-6" />

      <v-window v-model="tab">
        <!-- 缓存 -->
        <v-window-item value="cache">
          <div class="d-flex align-center justify-space-between flex-wrap ga-2">
            <div>
              <div class="text-subtitle-2">内存缓存</div>
              <div class="text-caption text-medium-emphasis">
                服务端进程内的 KV 缓存，按命名空间隔离；清除后下次访问会重新加载
              </div>
            </div>
            <div class="d-flex align-center ga-1">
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

          <v-table v-else density="comfortable" class="mt-2 console-table">
            <thead>
              <tr>
                <th>命名空间</th>
                <th style="width: 140px">条目数</th>
                <th style="width: 100px">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="ns in paged" :key="ns.name">
                <td class="font-weight-medium">{{ ns.name }}</td>
                <td class="tabular-nums">{{ ns.entries }}</td>
                <td>
                  <v-tooltip text="清除该命名空间缓存" location="top">
                    <template #activator="{ props: tip }">
                      <v-btn
                        v-bind="tip"
                        icon="mdi-delete-outline"
                        size="small"
                        variant="text"
                        color="error"
                        :disabled="!ns.entries"
                        @click="clearCache(ns.name)"
                      />
                    </template>
                  </v-tooltip>
                </td>
              </tr>
              <tr v-if="!namespaces.length">
                <td colspan="3" class="text-center text-medium-emphasis py-6">暂无缓存命名空间</td>
              </tr>
            </tbody>
          </v-table>

          <div v-if="!loading && totalPages > 1" class="d-flex justify-center mt-4">
            <v-pagination v-model="page" :length="totalPages" density="compact" />
          </div>
        </v-window-item>

        <!-- 图床（阿里云 OSS） -->
        <v-window-item value="image-bed">
          <div style="max-width: 640px">
            <div class="d-flex align-center justify-space-between mb-1">
              <div class="text-subtitle-2">连接信息</div>
              <v-chip
                size="x-small"
                variant="tonal"
                :color="ossConfigured ? 'success' : 'warning'"
              >
                {{ ossConfigured ? '已完成配置' : '配置不完整' }}
              </v-chip>
            </div>
            <div class="text-caption text-medium-emphasis mb-4">
              阿里云 OSS 的访问凭据与存储位置
            </div>

            <v-form @submit.prevent="saveOssConfig">
              <v-text-field
                v-model="ossConfig.region"
                label="Region"
                placeholder="oss-cn-hangzhou"
                density="comfortable"
              />
              <v-text-field
                v-model="ossConfig.bucket"
                label="Bucket"
                density="comfortable"
              />
              <v-text-field
                v-model="ossConfig.accessKeyId"
                label="AccessKey ID"
                density="comfortable"
              />
              <v-text-field
                v-model="ossConfig.accessKeySecret"
                label="AccessKey Secret"
                :type="showAccessKeySecret ? 'text' : 'password'"
                :append-inner-icon="showAccessKeySecret ? 'mdi-eye-off-outline' : 'mdi-eye-outline'"
                density="comfortable"
                autocomplete="off"
                @click:append-inner="showAccessKeySecret = !showAccessKeySecret"
              />

              <v-divider class="my-4" />

              <div class="text-subtitle-2 mb-1">路径与出口</div>
              <div class="text-caption text-medium-emphasis mb-4">
                对象存储路径前缀，以及对外访问 URL 的自定义前缀（如 CDN 域名）；留空时使用 OSS 默认公网地址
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

              <v-btn type="submit" color="primary" :loading="savingOssConfig">
                保存配置
              </v-btn>
            </v-form>
          </div>
        </v-window-item>

        <!-- 修改密码 -->
        <v-window-item value="password">
          <div style="max-width: 640px">
            <div class="text-subtitle-2 mb-1">修改登录密码</div>
            <div class="text-caption text-medium-emphasis mb-4">
              修改成功后将清空所有登录状态，需要使用新密码重新登录
            </div>

            <v-form @submit.prevent="changePassword">
              <v-text-field
                v-model="pwdForm.currentPassword"
                label="当前密码"
                type="password"
                density="comfortable"
                autocomplete="current-password"
              />
              <v-text-field
                v-model="pwdForm.newPassword"
                label="新密码（至少 6 位）"
                type="password"
                density="comfortable"
                autocomplete="new-password"
              />
              <v-text-field
                v-model="pwdForm.confirmPassword"
                label="确认新密码"
                type="password"
                density="comfortable"
                autocomplete="new-password"
              />
              <v-btn
                type="submit"
                color="primary"
                :loading="changingPwd"
                :disabled="!pwdForm.currentPassword || pwdForm.newPassword.length < 6"
              >
                更新密码
              </v-btn>
            </v-form>
          </div>
        </v-window-item>
      </v-window>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import { useClientPage } from '../composables/useClientPage'
import { confirmDialog } from '../composables/useConfirm'
import { extractErrorMessage } from '../lib/format'
import { api } from '../server'
import { useMainStore } from '../store/mainStore'

const route = useRoute()
const router = useRouter()
const mainStore = useMainStore()

const validTabs = ['cache', 'image-bed', 'password'] as const
type TabKey = (typeof validTabs)[number]

function resolveInitialTab(): TabKey {
  const q = route.query.tab
  return validTabs.includes(q as TabKey) ? (q as TabKey) : 'cache'
}

const tab = ref<TabKey>(resolveInitialTab())

const namespaces = ref<{ name: string; entries: number }[]>([])
const { page, totalPages, paged } = useClientPage(namespaces)
const loading = ref(true)

const ossConfig = ref({
  region: '',
  bucket: '',
  accessKeyId: '',
  accessKeySecret: '',
  pathPrefix: '',
  customUrlPrefix: '',
})
const showAccessKeySecret = ref(false)
const ossConfigured = computed(() =>
  Boolean(
    ossConfig.value.region &&
      ossConfig.value.bucket &&
      ossConfig.value.accessKeyId &&
      ossConfig.value.accessKeySecret,
  ),
)
const savingOssConfig = ref(false)

const pwdForm = ref({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
})
const changingPwd = ref(false)

async function loadOssConfig() {
  try {
    const res = await api.images.config.$get()
    if (res.ok) {
      const data = await res.json()
      ossConfig.value = {
        region: data.region,
        bucket: data.bucket,
        accessKeyId: data.accessKeyId,
        accessKeySecret: data.accessKeySecret,
        pathPrefix: data.pathPrefix,
        customUrlPrefix: data.customUrlPrefix,
      }
    }
  } catch {
    toast.error('图床配置加载失败')
  }
}

async function saveOssConfig() {
  savingOssConfig.value = true
  try {
    const res = await api.images.config.$put({ json: ossConfig.value })
    if (res.ok) {
      const data = await res.json()
      ossConfig.value = {
        region: data.region,
        bucket: data.bucket,
        accessKeyId: data.accessKeyId,
        accessKeySecret: data.accessKeySecret,
        pathPrefix: data.pathPrefix,
        customUrlPrefix: data.customUrlPrefix,
      }
      toast.success('图床配置已保存')
    } else {
      toast.error(await extractErrorMessage(res, '图床配置保存失败'))
    }
  } catch {
    toast.error('网络异常，图床配置保存失败')
  } finally {
    savingOssConfig.value = false
  }
}

async function load() {
  loading.value = true
  try {
    const res = await api.admin.cache.$get()
    if (res.ok) {
      const stats = await res.json()
      namespaces.value = Object.entries(stats).map(([name, entries]) => ({ name, entries }))
    } else {
      toast.error(await extractErrorMessage(res, '缓存信息加载失败'))
    }
  } catch {
    toast.error('网络异常，缓存信息加载失败')
  } finally {
    loading.value = false
  }
}

/**
 * 清除服务端内存缓存。
 * @param namespace 命名空间；不传时需确认后清除全部
 */
async function clearCache(namespace?: string) {
  if (!namespace) {
    const ok = await confirmDialog({
      title: '清除全部缓存',
      message: '确认清除服务端所有命名空间的内存缓存？',
      confirmText: '全部清除',
      confirmColor: 'error',
    })
    if (!ok) return
  }
  try {
    const res = namespace
      ? await api.admin.cache[':namespace'].$delete({ param: { namespace } })
      : await api.admin.cache.$delete()
    if (res.ok) {
      toast.success(namespace ? `已清除缓存「${namespace}」` : '已清除全部缓存')
      await load()
    } else {
      toast.error(await extractErrorMessage(res, '清除失败'))
    }
  } catch {
    toast.error('网络异常，清除失败')
  }
}

async function changePassword() {
  if (changingPwd.value) return
  if (pwdForm.value.newPassword !== pwdForm.value.confirmPassword) {
    toast.error('两次输入的新密码不一致')
    return
  }
  changingPwd.value = true
  try {
    const res = await api.auth.password.$put({
      json: {
        currentPassword: pwdForm.value.currentPassword,
        newPassword: pwdForm.value.newPassword,
      },
    })
    if (res.ok) {
      pwdForm.value = { currentPassword: '', newPassword: '', confirmPassword: '' }
      toast.success('密码已更新，请重新登录')
      mainStore.setToken(null)
    } else {
      toast.error(await extractErrorMessage(res, '密码修改失败'))
    }
  } catch {
    toast.error('网络异常，密码修改失败')
  } finally {
    changingPwd.value = false
  }
}

watch(
  () => route.query.tab,
  (q) => {
    if (validTabs.includes(q as TabKey) && tab.value !== q) {
      tab.value = q as TabKey
    }
  },
)

watch(tab, (next) => {
  if (route.query.tab !== next) {
    router.replace({ query: { ...route.query, tab: next } })
  }
})

onMounted(() => {
  load()
  loadOssConfig()
})
</script>

<style scoped>
.tabular-nums {
  font-variant-numeric: tabular-nums;
}
</style>
