<template>
  <div class="console-page">
    <div class="console-page-header">
      <div>
        <div class="console-page-title">分类、标签与系列</div>
        <div class="console-page-subtitle">管理文章归类维度、前台配色与系列合集</div>
      </div>
      <v-btn color="primary" prepend-icon="mdi-plus" @click="openNew">
        新建{{ label }}
      </v-btn>
    </div>

    <v-divider />

    <v-tabs v-model="tab" color="primary" density="compact" class="my-2">
      <v-tab value="categories">分类</v-tab>
      <v-tab value="tags">标签</v-tab>
      <v-tab value="series">系列</v-tab>
    </v-tabs>

    <v-divider />

    <v-progress-linear v-if="loading" indeterminate class="mt-1" />

    <v-table v-else density="comfortable" class="console-table">
      <thead>
        <tr>
          <th>名称</th>
          <th>Slug</th>
          <th style="width: 120px">已发布文章</th>
          <th v-if="tab !== 'series'" style="width: 150px">颜色</th>
          <th style="width: 136px">操作</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="item in paged"
          :key="item.id"
          :class="{ 'series-row': tab === 'series' }"
          @click="openSeries(item)"
        >
          <td>
            <div class="font-weight-medium">{{ item.name }}</div>
            <div v-if="tab === 'series' && item.description" class="text-caption text-medium-emphasis">
              {{ item.description }}
            </div>
          </td>
          <td class="text-medium-emphasis">{{ item.slug }}</td>
          <td class="text-body-2 text-medium-emphasis tabular-nums">
            {{ item.postCount ?? 0 }} 篇
          </td>
          <td v-if="tab !== 'series'">
            <div v-if="item.color" class="d-flex align-center ga-2">
              <span class="color-swatch" :style="{ background: item.color }" />
              <span class="text-caption text-medium-emphasis">{{ item.color }}</span>
            </div>
            <span v-else class="text-caption text-medium-emphasis">跟随主题色</span>
          </td>
          <td>
            <div class="d-flex align-center">
              <v-tooltip v-if="tab === 'series'" text="管理系列内文章" location="top">
                <template #activator="{ props: tip }">
                  <v-btn
                    v-bind="tip"
                    icon="mdi-format-list-numbered"
                    size="small"
                    variant="text"
                    @click.stop="openSeries(item)"
                  />
                </template>
              </v-tooltip>

              <v-tooltip :text="`编辑${label}`" location="top">
                <template #activator="{ props: tip }">
                  <v-btn
                    v-bind="tip"
                    icon="mdi-pencil-outline"
                    size="small"
                    variant="text"
                    @click.stop="openEdit(item)"
                  />
                </template>
              </v-tooltip>

              <v-tooltip :text="`删除${label}`" location="top">
                <template #activator="{ props: tip }">
                  <v-btn
                    v-bind="tip"
                    icon="mdi-delete-outline"
                    size="small"
                    variant="text"
                    color="error"
                    @click.stop="remove(item)"
                  />
                </template>
              </v-tooltip>
            </div>
          </td>
        </tr>
        <tr v-if="!list.length">
          <td :colspan="tab === 'series' ? 4 : 5" class="text-center text-medium-emphasis py-8">
            暂无{{ label }}
          </td>
        </tr>
      </tbody>
    </v-table>

    <div v-if="!loading && totalPages > 1" class="d-flex justify-center mt-4">
      <v-pagination v-model="page" :length="totalPages" density="compact" />
    </div>

    <v-dialog v-model="dialog" max-width="440">
      <v-card :title="dialogTitle">
        <v-form @submit.prevent="save">
          <v-card-text>
            <v-text-field
              v-model="form.name"
              label="名称"
              density="comfortable"
              autofocus
              @update:model-value="onNameChange"
            />
            <v-text-field
              v-model="form.slug"
              label="Slug"
              density="comfortable"
              @update:model-value="slugManual = true"
            />
            <v-textarea
              v-if="tab === 'series'"
              v-model="form.description"
              label="描述（可选）"
              density="comfortable"
              rows="2"
            />
            <ColorField
              v-else
              v-model="form.color"
              label="颜色"
              hint="留空时跟随站点主题色"
              density="comfortable"
              resettable
            />
          </v-card-text>
          <v-divider />
          <v-card-actions>
            <v-spacer />
            <v-btn variant="text" @click="dialog = false">取消</v-btn>
            <v-btn
              type="submit"
              color="primary"
              variant="flat"
              :loading="saving"
              :disabled="!form.name.trim() || !form.slug.trim()"
            >
              保存
            </v-btn>
          </v-card-actions>
        </v-form>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import ColorField from '../components/form/ColorField.vue'
import { useClientPage } from '../composables/useClientPage'
import { confirmDialog } from '../composables/useConfirm'
import { extractErrorMessage, toSlug } from '../lib/format'
import { api } from '../server'

type Item = {
  id: string
  name: string
  slug: string
  color: string | null
  description?: string | null
  postCount?: number
}

const router = useRouter()
const tab = ref<'categories' | 'tags' | 'series'>('categories')
const list = ref<Item[]>([])
const { page, totalPages, paged } = useClientPage(list)
const loading = ref(true)
const dialog = ref(false)
const saving = ref(false)
const editing = ref<Item | null>(null)
const slugManual = ref(false)
const form = ref({ name: '', slug: '', color: '', description: '' })

const label = computed(() => ({ categories: '分类', tags: '标签', series: '系列' })[tab.value])
const dialogTitle = computed(() => (editing.value ? '编辑' : '新建') + label.value)

function onNameChange(val: string) {
  if (!editing.value && !slugManual.value) {
    form.value.slug = toSlug(val)
  }
}

async function load() {
  loading.value = true
  try {
    const res = tab.value === 'categories'
      ? await api.categories.$get()
      : tab.value === 'tags'
        ? await api.tags.$get()
        : await api.series.$get()
    if (res.ok) {
      const data = await res.json()
      list.value = data.map((item) => ({
        ...item,
        name: 'title' in item ? item.title : item.name,
        color: 'color' in item ? item.color : null,
      })) as Item[]
    } else {
      toast.error(await extractErrorMessage(res, `${label.value}加载失败`))
    }
  } catch {
    toast.error('网络异常，加载失败')
  } finally {
    loading.value = false
  }
}

function openNew() {
  editing.value = null
  slugManual.value = false
  form.value = { name: '', slug: '', color: '', description: '' }
  dialog.value = true
}

function openEdit(item: Item) {
  editing.value = item
  slugManual.value = true
  form.value = {
    name: item.name,
    slug: item.slug,
    color: item.color ?? '',
    description: item.description ?? '',
  }
  dialog.value = true
}

async function save() {
  if (saving.value || !form.value.name.trim() || !form.value.slug.trim()) return
  saving.value = true
  try {
    let res: Response
    if (tab.value === 'series') {
      const json = {
        title: form.value.name.trim(),
        slug: form.value.slug.trim(),
        description: form.value.description,
      }
      res = editing.value
        ? await api.series[':id'].$put({ param: { id: editing.value.id }, json })
        : await api.series.$post({ json })
    } else {
      const endpoint = tab.value === 'categories' ? api.categories : api.tags
      const json = {
        name: form.value.name.trim(),
        slug: form.value.slug.trim(),
        color: form.value.color,
      }
      res = editing.value
        ? await endpoint[':id'].$put({ param: { id: editing.value.id }, json })
        : await endpoint.$post({ json })
    }

    if (res.ok) {
      toast.success(editing.value ? `${label.value}已更新` : `${label.value}已创建`)
      dialog.value = false
      await load()
    } else {
      toast.error(
        await extractErrorMessage(
          res,
          editing.value ? `${label.value}更新失败` : `${label.value}创建失败`,
        ),
      )
    }
  } catch {
    toast.error('网络异常，保存失败')
  } finally {
    saving.value = false
  }
}

async function remove(item: Item) {
  const ok = await confirmDialog({
    title: '确认删除',
    message: `确认删除${label.value}「${item.name}」？`,
    confirmText: '删除',
    confirmColor: 'error',
  })
  if (!ok) return
  try {
    const res = tab.value === 'categories'
      ? await api.categories[':id'].$delete({ param: { id: item.id } })
      : tab.value === 'tags'
        ? await api.tags[':id'].$delete({ param: { id: item.id } })
        : await api.series[':id'].$delete({ param: { id: item.id } })
    if (res.ok) {
      toast.success(`${label.value}已删除`)
      await load()
    } else {
      toast.error(await extractErrorMessage(res, '删除失败'))
    }
  } catch {
    toast.error('网络异常，删除失败')
  }
}

function openSeries(item: Item) {
  if (tab.value === 'series') router.push(`/series/${item.id}`)
}

watch(tab, () => {
  page.value = 1
  load()
})
onMounted(load)
</script>

<style scoped>
.color-swatch {
  width: 18px;
  height: 18px;
  border-radius: 6px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.25);
  flex-shrink: 0;
}

.series-row {
  cursor: pointer;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}
</style>
