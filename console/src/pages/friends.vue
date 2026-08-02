<template>
  <div class="pa-4">
    <div class="d-flex align-center mb-4">
      <span class="text-h6">友链管理</span>
      <v-spacer />
      <v-btn color="primary" prepend-icon="mdi-plus" @click="openNew">新建友链</v-btn>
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
          <th style="width: 110px">排序</th>
          <th style="width: 120px">操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(item, index) in list" :key="item.id">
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
            <v-btn
              icon="mdi-arrow-up" size="x-small" variant="text"
              :disabled="index === 0" @click="move(index, -1)"
            />
            <v-btn
              icon="mdi-arrow-down" size="x-small" variant="text"
              :disabled="index === list.length - 1" @click="move(index, 1)"
            />
          </td>
          <td>
            <v-btn icon="mdi-pencil" size="small" variant="text" @click="openEdit(item)" />
            <v-btn icon="mdi-delete" size="small" variant="text" color="error" @click="remove(item)" />
          </td>
        </tr>
        <tr v-if="!list.length">
          <td colspan="6" class="text-center text-medium-emphasis py-4">暂无友链</td>
        </tr>
      </tbody>
    </v-table>

    <v-dialog v-model="dialog" max-width="960">
      <v-card :title="editing ? '编辑友链' : '新建友链'">
        <v-card-text>
          <v-row>
            <v-col cols="12" md="6">
              <v-text-field v-model="form.name" label="站点名称" density="comfortable" />
              <v-text-field v-model="form.url" label="URL" density="comfortable" />
              <v-text-field v-model="form.description" label="描述" density="comfortable" />
              <div class="d-flex align-center ga-4 mb-2">
                <ColorField v-model="form.color" label="主题色" density="comfortable" hide-details />
                <v-btn-toggle v-model="form.style" mandatory density="comfortable" color="primary">
                  <v-btn value="solid" size="small">色块卡</v-btn>
                  <v-btn value="plain" size="small">白底卡</v-btn>
                </v-btn-toggle>
              </div>
              <v-text-field
                v-if="form.style === 'solid'"
                v-model="form.avatarUrl" label="头像 URL" density="comfortable"
              />
              <v-text-field v-model="form.backgroundUrl" label="背景图 URL（可选，链接条自动毛玻璃）" density="comfortable" />

              <v-divider class="my-2" />

              <v-text-field v-model="form.stickerUrl" label="贴纸图 URL（留空则不显示贴纸）" density="comfortable" />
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
                :style="{ '--link-color': form.color }"
              >
                <img v-if="form.backgroundUrl" class="preview-bg" :src="form.backgroundUrl" alt="" />
                <div v-if="form.style === 'solid'" class="preview-solid">
                  <img v-if="form.avatarUrl" class="preview-avatar" :src="form.avatarUrl" alt="" />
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
                  v-if="form.stickerUrl"
                  class="preview-sticker"
                  :src="form.stickerUrl"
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
import { ref, onMounted } from 'vue'
import ColorField from '../components/form/ColorField.vue'
import { api } from '../server'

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
const loading = ref(true)
const dialog = ref(false)
const saving = ref(false)
const editing = ref<Item | null>(null)

const emptyForm = () => ({
  name: '',
  url: '',
  description: '',
  color: '#65c294',
  style: 'solid' as 'solid' | 'plain',
  avatarUrl: '',
  backgroundUrl: '',
  stickerUrl: '',
  stickerX: 60,
  stickerY: 40,
  stickerWidth: 35,
  stickerRotate: 0,
})

const form = ref(emptyForm())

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
  if (editing.value) {
    await api['friend-links'][':id'].$put({
      param: { id: editing.value.id },
      json: buildPayload(),
    })
  } else {
    await api['friend-links'].$post({
      json: { ...buildPayload(), sortOrder: list.value.length },
    })
  }
  saving.value = false
  dialog.value = false
  load()
}

async function remove(item: Item) {
  if (!confirm(`确认删除友链「${item.name}」？`)) return
  const res = await api['friend-links'][':id'].$delete({ param: { id: item.id } })
  if (res.ok) load()
}

/** 交换相邻两项的位置，并按新顺序重写整表 sortOrder */
async function move(index: number, dir: 1 | -1) {
  const next = [...list.value]
  const [item] = next.splice(index, 1)
  next.splice(index + dir, 0, item)
  list.value = next
  await Promise.all(
    next.map((entry, i) =>
      entry.sortOrder === i
        ? Promise.resolve()
        : api['friend-links'][':id'].$put({ param: { id: entry.id }, json: { sortOrder: i } }),
    ),
  )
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
  background: var(--link-color);
}

.preview-card.style-plain {
  background: #fff;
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
  color: #fff;
  margin: 0;
}

.preview-desc {
  font-size: 16px;
  line-height: 1.3;
  color: rgba(255, 255, 255, 0.73);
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
  color: var(--link-color);
  margin: 0;
  text-align: center;
}

.preview-plain-desc {
  font-size: 13.5px;
  font-weight: 700;
  color: color-mix(in srgb, var(--link-color) 72%, transparent);
  margin: 2px 0 0;
  text-align: center;
}

.preview-sticker {
  position: absolute;
  pointer-events: none;
}

.preview-url-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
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
  background: rgba(255, 255, 255, 0.6);
  color: #fff;
}

.preview-card.style-plain .preview-url-bar {
  background: color-mix(in srgb, var(--link-color) 55%, transparent);
  color: #fff;
}

.preview-card.has-bg .preview-url-bar {
  background: rgba(255, 255, 255, 0.25);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: #fff;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
}
</style>
