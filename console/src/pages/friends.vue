<template>
  <div class="pa-4">
    <div class="d-flex align-center mb-4">
      <span class="text-h6">友链管理</span>
      <v-spacer />
      <v-btn
        v-if="list.length > 1"
        class="mr-2"
        variant="outlined"
        :color="sorting ? 'primary' : undefined"
        :prepend-icon="sorting ? 'mdi-content-save' : 'mdi-sort'"
        :loading="savingOrder"
        @click="toggleSorting"
      >
        {{ sorting ? '保存排序' : '调整排序' }}
      </v-btn>
      <v-btn color="primary" prepend-icon="mdi-plus" :disabled="sorting" @click="openNew">
        新建友链
      </v-btn>
    </div>

    <v-divider />

    <v-progress-linear v-if="loading" indeterminate class="mt-2" />

    <v-table v-else density="compact">
      <thead>
        <tr>
          <th style="width: 60px">颜色</th>
          <th>名称</th>
          <th>URL</th>
          <th style="width: 100px">样式</th>
          <th style="width: 120px">操作</th>
        </tr>
      </thead>
      <draggable
        v-model="displayList"
        tag="tbody"
        item-key="id"
        :disabled="!sorting"
      >
        <template #item="{ element: item }">
          <tr :class="{ 'sorting-row': sorting }">
            <td>
              <span
                class="color-dot"
                :class="{ hollow: item.card.style === 'plain' }"
                :style="{ '--dot-color': item.card.color }"
              />
            </td>
            <td>{{ item.name }}</td>
            <td class="text-medium-emphasis">{{ item.url }}</td>
            <td class="text-caption text-medium-emphasis">
              {{ item.card.style === 'solid' ? '色块' : '白底' }}
            </td>
            <td>
              <v-icon v-if="sorting" class="text-medium-emphasis" size="small">
                mdi-drag-horizontal-variant
              </v-icon>
              <template v-else>
                <v-btn icon="mdi-pencil" size="small" variant="text" @click="openEdit(item)" />
                <v-btn icon="mdi-delete" size="small" variant="text" color="error" @click="remove(item)" />
              </template>
            </td>
          </tr>
        </template>
      </draggable>
      <tbody v-if="!list.length">
        <tr>
          <td colspan="5" class="text-center text-medium-emphasis py-4">暂无友链</td>
        </tr>
      </tbody>
    </v-table>

    <div v-if="!loading && !sorting && totalPages > 1" class="d-flex justify-center mt-4">
      <v-pagination v-model="page" :length="totalPages" density="compact" />
    </div>

    <v-dialog v-model="dialog" max-width="960">
      <v-card :title="editing ? '编辑友链' : '新建友链'">
        <v-card-text>
          <v-row>
            <v-col cols="12" md="6">
              <v-text-field v-model="form.name" label="站点名称" density="comfortable" />
              <v-text-field v-model="form.url" label="URL" density="comfortable" />
              <v-text-field v-model="form.description" label="描述" density="comfortable" />
              <div class="d-flex align-center ga-4 mb-3">
                <ColorField v-model="form.color" label="主题色" density="comfortable" hide-details />
                <v-btn-toggle v-model="form.style" mandatory density="comfortable" color="primary">
                  <v-btn value="solid" size="small">色块卡</v-btn>
                  <v-btn value="plain" size="small">白底卡</v-btn>
                </v-btn-toggle>
              </div>
              <div class="text-caption text-medium-emphasis mb-1">
                自定义颜色（留空时按样式从主题色推导）
              </div>
              <v-row dense class="mb-1">
                <v-col cols="6">
                  <ColorField v-model="form.backgroundColor" label="背景色" density="compact" hide-details resettable />
                </v-col>
                <v-col cols="6">
                  <ColorField v-model="form.urlBarColor" label="URL 条颜色" density="compact" hide-details resettable />
                </v-col>
                <v-col cols="6">
                  <ColorField v-model="form.nameColor" label="名称颜色" density="compact" hide-details resettable />
                </v-col>
                <v-col cols="6">
                  <ColorField v-model="form.descriptionColor" label="描述颜色" density="compact" hide-details resettable />
                </v-col>
              </v-row>
              <IconImageField
                v-if="form.style === 'solid'"
                v-model="form.avatarUrl" label="头像 URL" density="comfortable"
              />
              <IconImageField v-model="form.backgroundUrl" label="背景图 URL（可选，链接条自动毛玻璃）" density="comfortable" />

              <v-divider class="my-2" />

              <IconImageField v-model="form.stickerUrl" label="贴纸图 URL（留空则不显示贴纸）" density="comfortable" />
              <template v-if="form.stickerUrl">
                <div class="text-caption text-medium-emphasis mb-1">
                  贴纸位置与大小（相对卡片的百分比）
                </div>
                <v-slider v-model="form.stickerX" label="X" :min="-30" :max="110" :step="0.5" density="compact" hide-details thumb-label />
                <v-slider v-model="form.stickerY" label="Y" :min="-30" :max="110" :step="0.5" density="compact" hide-details thumb-label />
                <v-slider v-model="form.stickerWidth" label="宽度" :min="5" :max="100" :step="0.5" density="compact" hide-details thumb-label />
                <v-slider v-model="form.stickerRotate" label="旋转" :min="-180" :max="180" :step="1" density="compact" hide-details thumb-label />
              </template>
            </v-col>

            <v-col cols="12" md="6">
              <div class="text-caption text-medium-emphasis mb-2">实时预览</div>
              <div
                class="preview-card"
                :class="[`style-${form.style}`, { 'has-bg': !!form.backgroundUrl }]"
                :style="previewVars"
              >
                <img v-if="previewBackgroundUrl" class="preview-bg" :src="previewBackgroundUrl" alt="" />
                <div v-if="form.style === 'solid'" class="preview-solid">
                  <img v-if="previewAvatarUrl" class="preview-avatar" :src="previewAvatarUrl" alt="" />
                  <div class="preview-solid-text">
                    <p class="preview-name">{{ form.name || '站点名称' }}</p>
                    <p v-if="form.description" class="preview-desc">{{ form.description }}</p>
                  </div>
                </div>
                <div v-else class="preview-plain">
                  <p class="preview-plain-name">{{ form.name || '站点名称' }}</p>
                  <p v-if="form.description" class="preview-plain-desc">{{ form.description }}</p>
                </div>
                <img
                  v-if="previewStickerUrl"
                  class="preview-sticker"
                  :src="previewStickerUrl"
                  alt=""
                  :style="{
                    left: `${form.stickerX}%`,
                    top: `${form.stickerY}%`,
                    width: `${form.stickerWidth}%`,
                    transform: form.stickerRotate ? `rotate(${form.stickerRotate}deg)` : undefined,
                  }"
                />
                <div class="preview-url-bar">{{ form.url || 'https://example.com' }}</div>
              </div>
            </v-col>
          </v-row>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn @click="dialog = false">取消</v-btn>
          <v-btn color="primary" :loading="saving" :disabled="!form.name || !form.url" @click="save">
            保存
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { toast } from 'vue-sonner'
import draggable from 'vuedraggable'
import ColorField from '../components/form/ColorField.vue'
import IconImageField from '../components/form/IconImageField.vue'
import { useClientPage } from '../composables/useClientPage'
import { confirmDialog } from '../composables/useConfirm'
import { api, resolveAssetUrl } from '../server'

interface Sticker {
  url: string
  x: number
  y: number
  width: number
  rotate?: number
}

interface Card {
  color: string
  style: 'solid' | 'plain'
  backgroundColor?: string
  nameColor?: string
  descriptionColor?: string
  urlBarColor?: string
  avatarUrl?: string
  backgroundUrl?: string
  sticker?: Sticker
}

interface Item {
  id: string
  name: string
  url: string
  description: string | null
  card: Card
  sortOrder: number
}

const list = ref<Item[]>([])
const { page, totalPages, paged } = useClientPage(list)
const loading = ref(true)
const dialog = ref(false)
const saving = ref(false)
const editing = ref<Item | null>(null)
const sorting = ref(false)
const savingOrder = ref(false)

/** 排序时展示完整列表以便跨页拖拽，平时只展示当前页 */
const displayList = computed({
  get: () => (sorting.value ? list.value : paged.value),
  set: (next) => {
    if (sorting.value) list.value = next
    else paged.value = next
  },
})

const emptyForm = () => ({
  name: '',
  url: '',
  description: '',
  color: '#65c294',
  style: 'solid' as 'solid' | 'plain',
  backgroundColor: '',
  nameColor: '',
  descriptionColor: '',
  urlBarColor: '',
  avatarUrl: '',
  backgroundUrl: '',
  stickerUrl: '',
  stickerX: 60,
  stickerY: 40,
  stickerWidth: 35,
  stickerRotate: 0,
})

const form = ref(emptyForm())

const previewBackgroundUrl = computed(() => resolveAssetUrl(form.value.backgroundUrl))
const previewAvatarUrl = computed(() => resolveAssetUrl(form.value.avatarUrl))
const previewStickerUrl = computed(() => resolveAssetUrl(form.value.stickerUrl))

/** 预览卡片的 CSS 变量；未自定义的颜色由样式表按 style 回退默认值 */
const previewVars = computed(() => {
  const f = form.value
  const vars: Record<string, string> = { '--fl-color': f.color }
  if (f.backgroundColor) vars['--fl-bg'] = f.backgroundColor
  if (f.nameColor) vars['--fl-name'] = f.nameColor
  if (f.descriptionColor) vars['--fl-desc'] = f.descriptionColor
  if (f.urlBarColor) vars['--fl-bar'] = f.urlBarColor
  return vars
})

async function load() {
  loading.value = true
  const res = await api['friend-links'].$get()
  if (res.ok) list.value = (await res.json()) as Item[]
  loading.value = false
}

function openNew() {
  editing.value = null
  form.value = emptyForm()
  dialog.value = true
}

function openEdit(item: Item) {
  editing.value = item
  form.value = {
    name: item.name,
    url: item.url,
    description: item.description ?? '',
    color: item.card.color,
    style: item.card.style,
    backgroundColor: item.card.backgroundColor ?? '',
    nameColor: item.card.nameColor ?? '',
    descriptionColor: item.card.descriptionColor ?? '',
    urlBarColor: item.card.urlBarColor ?? '',
    avatarUrl: item.card.avatarUrl ?? '',
    backgroundUrl: item.card.backgroundUrl ?? '',
    stickerUrl: item.card.sticker?.url ?? '',
    stickerX: item.card.sticker?.x ?? 60,
    stickerY: item.card.sticker?.y ?? 40,
    stickerWidth: item.card.sticker?.width ?? 35,
    stickerRotate: item.card.sticker?.rotate ?? 0,
  }
  dialog.value = true
}

/** 把表单收敛为 API 需要的 card JSON，空字段不写入 */
function buildPayload() {
  const f = form.value
  const card: Card = { color: f.color || '#65c294', style: f.style }
  if (f.backgroundColor) card.backgroundColor = f.backgroundColor
  if (f.nameColor) card.nameColor = f.nameColor
  if (f.descriptionColor) card.descriptionColor = f.descriptionColor
  if (f.urlBarColor) card.urlBarColor = f.urlBarColor
  if (f.style === 'solid' && f.avatarUrl) card.avatarUrl = f.avatarUrl
  if (f.backgroundUrl) card.backgroundUrl = f.backgroundUrl
  if (f.stickerUrl) {
    card.sticker = {
      url: f.stickerUrl,
      x: f.stickerX,
      y: f.stickerY,
      width: f.stickerWidth,
      ...(f.stickerRotate ? { rotate: f.stickerRotate } : {}),
    }
  }
  return { name: f.name, url: f.url, description: f.description || undefined, card }
}

async function save() {
  saving.value = true
  const res = editing.value
    ? await api['friend-links'][':id'].$put({
        param: { id: editing.value.id },
        json: buildPayload(),
      })
    : await api['friend-links'].$post({
        json: { ...buildPayload(), sortOrder: list.value.length },
      })
  saving.value = false
  if (res.ok) {
    toast.success(editing.value ? '友链已更新' : '友链已创建')
    dialog.value = false
    load()
  } else {
    toast.error(editing.value ? '友链更新失败' : '友链创建失败')
  }
}

async function remove(item: Item) {
  const ok = await confirmDialog({
    title: '确认删除',
    message: `确认删除友链「${item.name}」？`,
    confirmText: '删除',
    confirmColor: 'error',
  })
  if (!ok) return
  const res = await api['friend-links'][':id'].$delete({ param: { id: item.id } })
  if (res.ok) {
    toast.success('友链已删除')
    load()
  } else {
    toast.error('删除失败')
  }
}

/** 进入拖拽排序模式；再次点击时按当前列表顺序保存 sortOrder */
async function toggleSorting() {
  if (!sorting.value) {
    sorting.value = true
    return
  }
  savingOrder.value = true
  const results = await Promise.all(
    list.value.map((entry, i) =>
      entry.sortOrder === i
        ? Promise.resolve(null)
        : api['friend-links'][':id'].$put({ param: { id: entry.id }, json: { sortOrder: i } }),
    ),
  )
  savingOrder.value = false
  if (results.some((res) => res && !res.ok)) {
    toast.error('排序保存失败')
    return
  }
  toast.success('排序已保存')
  sorting.value = false
  load()
}

onMounted(load)
</script>

<style scoped>
.color-dot {
  display: inline-block;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  box-sizing: border-box;
  background: var(--dot-color);
  border: 3px solid var(--dot-color);
}

.color-dot.hollow {
  background: #fff;
}

.sorting-row {
  cursor: grab;
}

/* ── 实时预览：与前台 FriendLinkCard 同款样式，固定 409x181 设计尺寸 ── */
.preview-card {
  position: relative;
  width: 100%;
  max-width: 409px;
  aspect-ratio: 409 / 181;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: rgba(0, 0, 0, 0.08) 0 4px 12px;
}

.preview-card.style-solid {
  background: var(--fl-bg, var(--fl-color));
}

.preview-card.style-plain {
  background: var(--fl-bg, #fff);
}

.preview-bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.preview-solid {
  position: relative;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
}

.preview-avatar {
  width: 60px;
  height: 60px;
  border-radius: 9px;
  object-fit: cover;
  flex-shrink: 0;
  background: #d9d9d9;
}

.preview-name {
  font-size: 24px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--fl-name, #fff);
  margin: 0;
}

.preview-desc {
  font-size: 16px;
  line-height: 1.3;
  color: var(--fl-desc, rgba(255, 255, 255, 0.73));
  margin: 4px 0 0;
}

.preview-plain {
  position: relative;
  height: calc(100% - 30px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0 24px;
  box-sizing: border-box;
}

.preview-plain-name {
  font-size: 40px;
  font-weight: 900;
  line-height: 1.2;
  color: var(--fl-name, var(--fl-color));
  margin: 0;
  text-align: center;
}

.preview-plain-desc {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--fl-desc, color-mix(in srgb, var(--fl-color) 72%, transparent));
  margin: 2px 0 0;
  text-align: center;
}

/* 贴纸覆盖在 URL 条之上 */
.preview-sticker {
  position: absolute;
  z-index: 2;
  pointer-events: none;
}

.preview-url-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1;
  height: 30px;
  display: flex;
  align-items: center;
  padding: 0 16px;
  font-size: 14px;
  font-weight: 900;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.preview-card.style-solid .preview-url-bar {
  background: var(--fl-bar, rgba(255, 255, 255, 0.6));
  color: #fff;
}

.preview-card.style-plain .preview-url-bar {
  background: var(--fl-bar, color-mix(in srgb, var(--fl-color) 55%, transparent));
  color: #fff;
}

.preview-card.has-bg .preview-url-bar {
  background: var(--fl-bar, rgba(255, 255, 255, 0.25));
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: #fff;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
}
</style>
