<template>
  <div class="pa-4">
    <div class="d-flex align-center mb-4">
      <span class="text-h6">分类、标签与系列</span>
      <v-spacer />
      <v-btn color="primary" prepend-icon="mdi-plus" @click="openNew">
        新建{{ label }}
      </v-btn>
    </div>

    <v-divider />

    <v-tabs v-model="tab" class="my-2">
      <v-tab value="categories">分类</v-tab>
      <v-tab value="tags">标签</v-tab>
      <v-tab value="series">系列</v-tab>
    </v-tabs>

    <v-divider />

    <v-progress-linear v-if="loading" indeterminate class="mt-2" />

    <v-table v-else density="compact">
      <thead>
        <tr>
          <th>名称</th>
          <th>Slug</th>
          <th style="width: 140px">{{ tab === 'series' ? '文章数' : '颜色' }}</th>
          <th style="width: 120px">操作</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="item in paged"
          :key="item.id"
          :class="{ 'series-row': tab === 'series' }"
          @click="openSeries(item)"
        >
          <td>{{ item.name }}</td>
          <td class="text-medium-emphasis">{{ item.slug }}</td>
          <td>
            <span v-if="tab === 'series'" class="text-caption text-medium-emphasis">
              {{ item.postCount ?? 0 }} 篇
            </span>
            <div v-else-if="item.color" class="d-flex align-center ga-2">
              <span class="color-swatch" :style="{ background: item.color }" />
              <span class="text-caption text-medium-emphasis">{{ item.color }}</span>
            </div>
            <span v-else class="text-caption text-medium-emphasis">主题色</span>
          </td>
          <td>
            <v-btn icon="mdi-pencil" size="small" variant="text" @click.stop="openEdit(item)" />
            <v-btn icon="mdi-delete" size="small" variant="text" color="error" @click.stop="remove(item)" />
          </td>
        </tr>
        <tr v-if="!list.length">
          <td colspan="4" class="text-center text-medium-emphasis py-4">
            暂无{{ label }}
          </td>
        </tr>
      </tbody>
    </v-table>

    <div v-if="!loading && totalPages > 1" class="d-flex justify-center mt-4">
      <v-pagination v-model="page" :length="totalPages" density="compact" />
    </div>

    <v-dialog v-model="dialog" max-width="420">
      <v-card :title="dialogTitle">
        <v-card-text>
          <v-text-field v-model="form.name" label="名称" />
          <v-text-field v-model="form.slug" label="Slug" />
          <v-textarea
            v-if="tab === 'series'"
            v-model="form.description"
            label="描述"
            rows="2"
          />
          <ColorField
            v-else
            v-model="form.color"
            label="颜色"
            hint="留空时使用主题色"
            resettable
          />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn @click="dialog = false">取消</v-btn>
          <v-btn color="primary" :loading="saving" @click="save">保存</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from 'vue-sonner'
import ColorField from '../components/form/ColorField.vue'
import { useClientPage } from '../composables/useClientPage'
import { confirmDialog } from '../composables/useConfirm'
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
const form = ref({ name: '', slug: '', color: '', description: '' })

const label = computed(() => ({ categories: '分类', tags: '标签', series: '系列' })[tab.value])
const dialogTitle = computed(() => (editing.value ? '编辑' : '新建') + label.value)

async function load() {
  loading.value = true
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
  }
  loading.value = false
}

function openNew() {
  editing.value = null
  form.value = { name: '', slug: '', color: '', description: '' }
  dialog.value = true
}

function openEdit(item: Item) {
  editing.value = item
  form.value = {
    name: item.name,
    slug: item.slug,
    color: item.color ?? '',
    description: item.description ?? '',
  }
  dialog.value = true
}

async function save() {
  saving.value = true
  let res
  if (tab.value === 'series') {
    const json = {
      title: form.value.name,
      slug: form.value.slug,
      description: form.value.description || undefined,
    }
    res = editing.value
      ? await api.series[':id'].$put({ param: { id: editing.value.id }, json })
      : await api.series.$post({ json })
  } else {
    const endpoint = tab.value === 'categories' ? api.categories : api.tags
    const json = { name: form.value.name, slug: form.value.slug, color: form.value.color }
    res = editing.value
      ? await endpoint[':id'].$put({ param: { id: editing.value.id }, json })
      : await endpoint.$post({ json })
  }
  saving.value = false
  if (res.ok) {
    toast.success(editing.value ? `${label.value}已更新` : `${label.value}已创建`)
    dialog.value = false
    load()
  } else {
    toast.error(editing.value ? `${label.value}更新失败` : `${label.value}创建失败`)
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
  const res = tab.value === 'categories'
    ? await api.categories[':id'].$delete({ param: { id: item.id } })
    : tab.value === 'tags'
      ? await api.tags[':id'].$delete({ param: { id: item.id } })
      : await api.series[':id'].$delete({ param: { id: item.id } })
  if (res.ok) {
    toast.success(`${label.value}已删除`)
    load()
  } else {
    toast.error('删除失败')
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
  border: 1px solid rgba(0, 0, 0, 0.12);
  flex-shrink: 0;
}

.series-row {
  cursor: pointer;
}
</style>
