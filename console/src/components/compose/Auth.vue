<template>
  <div class="auth-page">
    <div class="auth-top-actions">
      <v-btn
        :icon="mainStore.themeMode === 'dark' ? 'mdi-weather-sunny' : 'mdi-weather-night'"
        variant="text"
        size="small"
        :title="mainStore.themeMode === 'dark' ? '切换浅色主题' : '切换深色主题'"
        @click="toggleTheme"
      />
    </div>

    <div class="auth-panel">
      <div class="auth-brand">
        <img class="auth-logo" :src="logoSrc" alt="KTBlog" height="32" />
        <div class="text-caption text-medium-emphasis mt-2">
          登录管理后台以继续操作
        </div>
      </div>

      <v-divider class="my-6" />

      <v-alert
        v-if="errorMsg"
        type="error"
        variant="tonal"
        density="compact"
        class="mb-4"
        :text="errorMsg"
      />

      <v-form @submit.prevent="login">
        <v-text-field
          v-model="username"
          label="用户名"
          prepend-inner-icon="mdi-account-outline"
          autocomplete="username"
          density="comfortable"
          autofocus
          :disabled="submitting"
        />
        <v-text-field
          v-model="password"
          label="密码"
          prepend-inner-icon="mdi-lock-outline"
          :append-inner-icon="showPassword ? 'mdi-eye-off-outline' : 'mdi-eye-outline'"
          :type="showPassword ? 'text' : 'password'"
          autocomplete="current-password"
          density="comfortable"
          :disabled="submitting"
          @click:append-inner="showPassword = !showPassword"
        />

        <v-btn
          type="submit"
          color="primary"
          size="large"
          block
          class="mt-2"
          :loading="submitting"
          :disabled="!username.trim() || !password"
        >
          登录
        </v-btn>
      </v-form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useTheme } from 'vuetify'
import { toast } from 'vue-sonner'
import { api } from '../../server'
import { useMainStore } from '../../store/mainStore'
import logoLight from '../../../../share_assets/logo.svg?url'
import logoDark from '../../../../share_assets/logo_dark.svg?url'

const mainStore = useMainStore()
const theme = useTheme()

const username = ref('')
const password = ref('')
const showPassword = ref(false)
const submitting = ref(false)
const errorMsg = ref('')

const logoSrc = computed(() =>
  theme.global.current.value.dark ? logoDark : logoLight,
)

function toggleTheme() {
  mainStore.toggleThemeMode()
  theme.global.name.value = mainStore.themeMode
}

async function login() {
  if (submitting.value || !username.value.trim() || !password.value) return
  submitting.value = true
  errorMsg.value = ''

  try {
    const res = await api.auth.login.$post({
      json: { username: username.value.trim(), password: password.value },
    })
    if (!res.ok) {
      errorMsg.value = '登录请求失败，请检查后端服务状态'
      return
    }
    const data = await res.json()
    if (data.success) {
      mainStore.setToken(data.token)
      toast.success('登录成功')
    } else {
      errorMsg.value = '用户名或密码错误'
    }
  } catch {
    errorMsg.value = '无法连接到服务器，请确认后端已启动'
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.auth-page {
  position: relative;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgb(var(--v-theme-background));
}

.auth-top-actions {
  position: fixed;
  top: 16px;
  right: 16px;
}

.auth-panel {
  width: 100%;
  max-width: 380px;
}

.auth-brand {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.auth-logo {
  display: block;
  height: 30px;
  width: auto;
}
</style>
