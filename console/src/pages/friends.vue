<template>
  <div class="friends-root">
    <!-- 列表视图 -->
    <div v-if="!editorOpen" class="console-page">
    <div class="console-page-header">
      <div>
        <div class="console-page-title">友链管理</div>
        <div class="console-page-subtitle">
          {{ sorting ? '拖动列表行调整顺序' : `共 ${list.length} 个友情链接` }}
        </div>
      </div>

      <div class="d-flex align-center ga-2">
        <v-btn
          v-if="sorting"
          variant="text"
          :disabled="savingOrder"
          @click="cancelSorting"
        >
          取消
        </v-btn>
        <v-btn
          v-if="list.length > 1"
          :variant="sorting ? 'flat' : 'tonal'"
          :color="sorting ? 'primary' : undefined"
          :prepend-icon="sorting ? 'mdi-content-save-outline' : 'mdi-sort'"
          :loading="savingOrder"
          @click="toggleSorting"
        >
          {{ sorting ? '保存排序' : '调整排序' }}
        </v-btn>
        <v-btn color="primary" prepend-icon="mdi-plus" :disabled="sorting" @click="openNew">
          新建友链
        </v-btn>
      </div>
    </div>

    <v-divider />

    <v-progress-linear v-if="loading" indeterminate class="mt-1" />

    <v-table v-else density="comfortable" class="console-table">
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
          <tr
            :class="{ 'sorting-row': sorting, 'clickable-row': !sorting }"
            @click="!sorting && openEdit(item)"
          >
            <td>
              <span
                class="color-dot"
                :class="{ hollow: item.card.style === 'plain' }"
                :style="{ '--dot-color': item.card.color }"
              />
            </td>
            <td>
              <div class="font-weight-medium">{{ item.name }}</div>
              <div v-if="item.description" class="text-caption text-medium-emphasis">
                {{ item.description }}
              </div>
            </td>
            <td>
              <a
                class="url-link text-body-2 text-medium-emphasis"
                :href="item.url"
                target="_blank"
                rel="noopener noreferrer"
                @click.stop
              >
                {{ item.url }}
              </a>
            </td>
            <td class="text-caption text-medium-emphasis text-no-wrap">
              {{ item.card.style === 'solid' ? '色块' : '白底' }}
            </td>
            <td @click.stop>
              <v-icon v-if="sorting" class="text-medium-emphasis" size="small">
                mdi-drag-horizontal-variant
              </v-icon>
              <div v-else class="d-flex align-center">
                <v-tooltip text="编辑" location="top">
                  <template #activator="{ props: tip }">
                    <v-btn
                      v-bind="tip"
                      icon="mdi-pencil-outline"
                      size="small"
                      variant="text"
                      @click="openEdit(item)"
                    />
                  </template>
                </v-tooltip>
                <v-tooltip text="删除" location="top">
                  <template #activator="{ props: tip }">
                    <v-btn
                      v-bind="tip"
                      icon="mdi-delete-outline"
                      size="small"
                      variant="text"
                      color="error"
                      @click="remove(item)"
                    />
                  </template>
                </v-tooltip>
              </div>
            </td>
          </tr>
        </template>
      </draggable>
      <tbody v-if="!list.length">
        <tr>
          <td colspan="5" class="text-center text-medium-emphasis py-8">暂无友链</td>
        </tr>
      </tbody>
    </v-table>

    <div v-if="!loading && !sorting && totalPages > 1" class="d-flex justify-center mt-4">
      <v-pagination v-model="page" :length="totalPages" density="compact" />
    </div>
  </div>

  <!-- 友链卡片工作台：左画布直接操纵 + 右属性检查器（与文章编辑器同构） -->
  <div v-else class="studio-page">
    <div class="studio-topbar">
      <v-tooltip text="返回列表" location="bottom">
        <template #activator="{ props: tip }">
          <v-btn
            v-bind="tip"
            icon="mdi-arrow-left"
            variant="text"
            density="comfortable"
            @click="requestCloseEditor"
          />
        </template>
      </v-tooltip>

      <span class="text-subtitle-2 font-weight-medium">
        {{ editing ? '编辑友链' : '新建友链' }}
      </span>

      <v-spacer />

      <v-tooltip text="切换画布底色" location="bottom">
        <template #activator="{ props: tip }">
          <v-btn
            v-bind="tip"
            :icon="canvasBg === 'light' ? 'mdi-weather-night' : 'mdi-weather-sunny'"
            variant="text"
            size="small"
            @click="canvasBg = canvasBg === 'light' ? 'dark' : 'light'"
          />
        </template>
      </v-tooltip>

      <v-btn
        v-if="!editing"
        variant="tonal"
        size="small"
        :loading="saving && saveNext"
        :disabled="saving || !canSubmit"
        @click="save(true)"
      >
        保存并新建
      </v-btn>

      <v-tooltip text="Ctrl+S" location="bottom">
        <template #activator="{ props: tip }">
          <v-btn
            v-bind="tip"
            color="primary"
            variant="flat"
            size="small"
            :loading="saving && !saveNext"
            :disabled="saving || !canSubmit"
            @click="save(false)"
          >
            保存
          </v-btn>
        </template>
      </v-tooltip>
    </div>

    <v-divider />

    <div class="studio-body">
      <!-- 左侧自由画布：1:1 真实卡片尺寸 + 贴纸直接操纵 -->
      <div
        class="studio-canvas"
        :class="`studio-canvas--${canvasBg}`"
        @pointerdown.self="stickerSelected = false"
      >
        <div
          ref="previewCardEl"
          class="preview-card"
          :class="[`style-${form.style}`, { 'has-bg': !!form.backgroundUrl }]"
          :style="previewVars"
          @pointerdown.self="stickerSelected = false"
        >
          <img
            v-if="previewBackgroundUrl"
            class="preview-bg"
            :src="previewBackgroundUrl"
            alt=""
            draggable="false"
          />

          <div v-if="form.style === 'solid'" class="preview-solid">
            <img
              v-if="previewAvatarUrl"
              class="preview-avatar"
              :src="previewAvatarUrl"
              alt=""
              draggable="false"
            />
            <div class="preview-solid-text">
              <p class="preview-name" @click="focusField(nameFieldRef)">
                {{ form.name || '站点名称' }}
              </p>
              <p
                v-if="form.description"
                class="preview-desc"
                @click="focusField(descFieldRef)"
              >
                {{ form.description }}
              </p>
            </div>
          </div>

          <div v-else class="preview-plain">
            <p class="preview-plain-name" @click="focusField(nameFieldRef)">
              {{ form.name || '站点名称' }}
            </p>
            <p
              v-if="form.description"
              class="preview-plain-desc"
              @click="focusField(descFieldRef)"
            >
              {{ form.description }}
            </p>
          </div>

          <div
            v-if="previewStickerUrl"
            ref="stickerBoxEl"
            class="sticker-box"
            :class="{ 'sticker-box--active': stickerSelected || activeGesture !== null }"
            :style="{
              left: `${form.stickerX}%`,
              top: `${form.stickerY}%`,
              width: `${form.stickerWidth}%`,
              transform: form.stickerRotate ? `rotate(${form.stickerRotate}deg)` : undefined,
            }"
            @pointerdown.stop="startStickerGesture('move', $event)"
            @wheel.prevent="onStickerWheel"
            @dblclick.stop="resetStickerTransform"
          >
            <img
              class="sticker-img"
              :src="previewStickerUrl"
              alt=""
              draggable="false"
            />
            <button
              type="button"
              class="sticker-handle sticker-handle--rotate"
              @pointerdown.stop="startStickerGesture('rotate', $event)"
            >
              <v-icon size="12" color="white">mdi-rotate-right</v-icon>
            </button>
            <button
              type="button"
              class="sticker-handle sticker-handle--resize"
              @pointerdown.stop="startStickerGesture('resize', $event)"
            />
          </div>

          <div class="preview-url-bar" @click="focusField(urlFieldRef)">
            {{ displayPreviewUrl }}
          </div>
        </div>

        <!-- 底部极简样式切换 -->
        <div class="canvas-dock">
          <v-btn-toggle v-model="form.style" mandatory density="compact" color="primary">
            <v-btn value="solid" size="small">色块卡</v-btn>
            <v-btn value="plain" size="small">白底卡</v-btn>
          </v-btn-toggle>
        </div>
      </div>

      <!-- 右侧属性检查器：分割线分区，零冗余提示 -->
      <aside class="studio-inspector">
        <div class="inspector-section">
          <div class="inspector-label">内容</div>
          <v-text-field
            ref="nameFieldRef"
            v-model="form.name"
            label="名称"
            density="compact"
            hide-details
            class="mb-3"
          />
          <v-text-field
            ref="urlFieldRef"
            v-model="form.url"
            label="URL"
            density="compact"
            hide-details
            class="mb-3"
            @blur="onUrlBlur"
          />
          <v-text-field
            ref="descFieldRef"
            v-model="form.description"
            label="描述"
            density="compact"
            hide-details
          />
        </div>

        <v-divider />

        <div class="inspector-section">
          <div class="inspector-label">配色</div>
          <ColorField
            v-model="form.color"
            label="主题色"
            density="compact"
            hide-details
          />

          <div class="sub-toggle mt-3" @click="showDetailColors = !showDetailColors">
            <span class="text-caption text-medium-emphasis">
              细节覆盖{{ customColorCount ? ` (${customColorCount})` : '' }}
            </span>
            <div class="d-flex align-center ga-1">
              <v-btn
                v-if="customColorCount"
                variant="text"
                size="x-small"
                @click.stop="resetCustomColors"
              >
                重置
              </v-btn>
              <v-icon size="16" class="text-medium-emphasis">
                {{ showDetailColors ? 'mdi-chevron-up' : 'mdi-chevron-down' }}
              </v-icon>
            </div>
          </div>

          <v-expand-transition>
            <div v-if="showDetailColors" class="color-grid mt-2">
              <ColorField v-model="form.backgroundColor" label="背景" density="compact" hide-details resettable />
              <ColorField v-model="form.urlBarColor" label="链接条" density="compact" hide-details resettable />
              <ColorField v-model="form.nameColor" label="名称" density="compact" hide-details resettable />
              <ColorField v-model="form.descriptionColor" label="描述" density="compact" hide-details resettable />
            </div>
          </v-expand-transition>
        </div>

        <v-divider />

        <div class="inspector-section">
          <div class="inspector-label">素材与贴纸</div>
          <IconImageField
            v-if="form.style === 'solid'"
            v-model="form.avatarUrl"
            label="头像"
            density="compact"
            hide-details
            class="mb-3"
          />
          <IconImageField
            v-model="form.backgroundUrl"
            label="背景图"
            density="compact"
            hide-details
            class="mb-3"
          />
          <IconImageField
            v-model="form.stickerUrl"
            label="贴纸"
            density="compact"
            hide-details
          />

          <div v-if="form.stickerUrl" class="transform-grid mt-3">
            <v-text-field
              v-model.number="form.stickerX"
              prefix="X"
              suffix="%"
              type="number"
              step="0.5"
              density="compact"
              hide-details
            />
            <v-text-field
              v-model.number="form.stickerY"
              prefix="Y"
              suffix="%"
              type="number"
              step="0.5"
              density="compact"
              hide-details
            />
            <v-text-field
              v-model.number="form.stickerWidth"
              prefix="W"
              suffix="%"
              type="number"
              min="5"
              max="100"
              step="0.5"
              density="compact"
              hide-details
            />
            <v-text-field
              v-model.number="form.stickerRotate"
              prefix="R"
              suffix="°"
              type="number"
              step="1"
              density="compact"
              hide-details
            />
          </div>
        </div>
      </aside>
    </div>
  </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useTheme } from 'vuetify'
import { toast } from 'vue-sonner'
import draggable from 'vuedraggable'
import ColorField from '../components/form/ColorField.vue'
import IconImageField from '../components/form/IconImageField.vue'
import { useClientPage } from '../composables/useClientPage'
import { confirmDialog } from '../composables/useConfirm'
import { useUnsavedGuard } from '../composables/useUnsavedGuard'
import { extractErrorMessage } from '../lib/format'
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
const orderBackup = ref<Item[]>([])
const { page, totalPages, paged } = useClientPage(list)
const loading = ref(true)
const editorOpen = ref(false)
const saving = ref(false)
const saveNext = ref(false)
const editing = ref<Item | null>(null)
const sorting = ref(false)
const savingOrder = ref(false)

const theme = useTheme()
const canvasBg = ref<'light' | 'dark'>(theme.global.current.value.dark ? 'dark' : 'light')
const showDetailColors = ref(false)
const stickerSelected = ref(false)

const previewCardEl = ref<HTMLElement | null>(null)
const stickerBoxEl = ref<HTMLElement | null>(null)
const nameFieldRef = ref<{ focus: () => void } | null>(null)
const urlFieldRef = ref<{ focus: () => void } | null>(null)
const descFieldRef = ref<{ focus: () => void } | null>(null)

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
  stickerY: 36,
  stickerWidth: 34,
  stickerRotate: 0,
})

const form = ref(emptyForm())
const initialSnapshot = ref(JSON.stringify(emptyForm()))

const editorDirty = computed(
  () => editorOpen.value && JSON.stringify(form.value) !== initialSnapshot.value,
)

useUnsavedGuard(editorDirty, '当前友链有尚未保存的更改，确定要离开吗？')

/**
 * 补全缺少协议头的 URL（如 example.com -> https://example.com）。
 * @param raw 原始输入
 * @returns 带协议头的 URL；空串原样返回
 */
function normalizeUrl(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return trimmed
  return `https://${trimmed}`
}

const canSubmit = computed(() => Boolean(form.value.name.trim() && form.value.url.trim()))
const displayPreviewUrl = computed(() => normalizeUrl(form.value.url) || 'https://example.com')

const customColorCount = computed(() => {
  const f = form.value
  return [f.backgroundColor, f.urlBarColor, f.nameColor, f.descriptionColor].filter(Boolean).length
})

const previewBackgroundUrl = computed(() => resolveAssetUrl(form.value.backgroundUrl))
const previewAvatarUrl = computed(() => resolveAssetUrl(form.value.avatarUrl))
const previewStickerUrl = computed(() => resolveAssetUrl(form.value.stickerUrl))

/** 预览卡片的 CSS 变量；未自定义的颜色由样式表按 style 回退默认值 */
const previewVars = computed(() => {
  const f = form.value
  const vars: Record<string, string> = { '--fl-color': f.color || '#65c294' }
  if (f.backgroundColor) vars['--fl-bg'] = f.backgroundColor
  if (f.nameColor) vars['--fl-name'] = f.nameColor
  if (f.descriptionColor) vars['--fl-desc'] = f.descriptionColor
  if (f.urlBarColor) vars['--fl-bar'] = f.urlBarColor
  return vars
})

function focusField(field: { focus: () => void } | null) {
  field?.focus()
}

function onUrlBlur() {
  const trimmed = form.value.url.trim()
  if (trimmed) form.value.url = normalizeUrl(trimmed)
}

function resetCustomColors() {
  form.value.backgroundColor = ''
  form.value.urlBarColor = ''
  form.value.nameColor = ''
  form.value.descriptionColor = ''
}

function resetStickerTransform() {
  form.value.stickerX = 60
  form.value.stickerY = 36
  form.value.stickerWidth = 34
  form.value.stickerRotate = 0
}

// ── 画布贴纸直接操纵（拖拽 / 缩放 / 旋转 / 滚轮） ──

type GestureMode = 'move' | 'resize' | 'rotate'
const activeGesture = ref<GestureMode | null>(null)

interface GestureContext {
  mode: GestureMode
  startClientX: number
  startClientY: number
  startX: number
  startY: number
  startWidth: number
  startRotate: number
  cardWidth: number
  cardHeight: number
  centerX: number
  centerY: number
  startAngle: number
}

let gestureCtx: GestureContext | null = null

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function roundStep(value: number, step: number) {
  return Math.round(value / step) * step
}

function normalizeAngle(deg: number) {
  const angle = ((deg + 180) % 360 + 360) % 360 - 180
  return angle === -180 ? 180 : angle
}

/**
 * 启动预览卡贴纸的指针手势（移动、缩放或旋转），按住 Shift 吸附网格/15°。
 * @param mode 手势类型
 * @param e 指针按下事件
 */
function startStickerGesture(mode: GestureMode, e: PointerEvent) {
  if (!previewCardEl.value || !stickerBoxEl.value) return
  e.preventDefault()
  stickerSelected.value = true

  const cardRect = previewCardEl.value.getBoundingClientRect()
  const boxRect = stickerBoxEl.value.getBoundingClientRect()
  const centerX = boxRect.left + boxRect.width / 2
  const centerY = boxRect.top + boxRect.height / 2

  gestureCtx = {
    mode,
    startClientX: e.clientX,
    startClientY: e.clientY,
    startX: Number(form.value.stickerX) || 0,
    startY: Number(form.value.stickerY) || 0,
    startWidth: Number(form.value.stickerWidth) || 34,
    startRotate: Number(form.value.stickerRotate) || 0,
    cardWidth: Math.max(1, cardRect.width),
    cardHeight: Math.max(1, cardRect.height),
    centerX,
    centerY,
    startAngle: Math.atan2(e.clientY - centerY, e.clientX - centerX),
  }
  activeGesture.value = mode
  window.addEventListener('pointermove', onGestureMove)
  window.addEventListener('pointerup', onGestureEnd)
  window.addEventListener('pointercancel', onGestureEnd)
}

function onGestureMove(e: PointerEvent) {
  if (!gestureCtx) return
  const ctx = gestureCtx

  if (ctx.mode === 'move') {
    const dxPct = ((e.clientX - ctx.startClientX) / ctx.cardWidth) * 100
    const dyPct = ((e.clientY - ctx.startClientY) / ctx.cardHeight) * 100
    const step = e.shiftKey ? 5 : 0.5
    form.value.stickerX = clamp(roundStep(ctx.startX + dxPct, step), -30, 110)
    form.value.stickerY = clamp(roundStep(ctx.startY + dyPct, step), -30, 110)
    return
  }

  if (ctx.mode === 'resize') {
    const rad = (ctx.startRotate * Math.PI) / 180
    const dx = e.clientX - ctx.startClientX
    const dy = e.clientY - ctx.startClientY
    const localDx = dx * Math.cos(rad) + dy * Math.sin(rad)
    const step = e.shiftKey ? 5 : 0.5
    form.value.stickerWidth = clamp(
      roundStep(ctx.startWidth + (localDx / ctx.cardWidth) * 100, step),
      5,
      100,
    )
    return
  }

  const curAngle = Math.atan2(e.clientY - ctx.centerY, e.clientX - ctx.centerX)
  const deltaDeg = ((curAngle - ctx.startAngle) * 180) / Math.PI
  const step = e.shiftKey ? 15 : 1
  form.value.stickerRotate = normalizeAngle(roundStep(ctx.startRotate + deltaDeg, step))
}

function onGestureEnd() {
  gestureCtx = null
  activeGesture.value = null
  window.removeEventListener('pointermove', onGestureMove)
  window.removeEventListener('pointerup', onGestureEnd)
  window.removeEventListener('pointercancel', onGestureEnd)
}

function onStickerWheel(e: WheelEvent) {
  stickerSelected.value = true
  const dir = e.deltaY < 0 ? 1 : -1
  if (e.shiftKey) {
    form.value.stickerRotate = normalizeAngle((Number(form.value.stickerRotate) || 0) + dir * 5)
  } else {
    form.value.stickerWidth = clamp(
      roundStep((Number(form.value.stickerWidth) || 34) + dir * 2, 0.5),
      5,
      100,
    )
  }
}

async function load() {
  loading.value = true
  try {
    const res = await api['friend-links'].$get()
    if (res.ok) list.value = (await res.json()) as Item[]
    else toast.error(await extractErrorMessage(res, '友链列表加载失败'))
  } catch {
    toast.error('网络异常，友链列表加载失败')
  } finally {
    loading.value = false
  }
}

function openStudio(nextForm: ReturnType<typeof emptyForm>, target: Item | null) {
  editing.value = target
  form.value = nextForm
  initialSnapshot.value = JSON.stringify(nextForm)
  canvasBg.value = theme.global.current.value.dark ? 'dark' : 'light'
  showDetailColors.value = Boolean(
    nextForm.backgroundColor || nextForm.urlBarColor || nextForm.nameColor || nextForm.descriptionColor,
  )
  stickerSelected.value = false
  editorOpen.value = true
  nextTick(() => nameFieldRef.value?.focus())
}

function openNew() {
  openStudio(emptyForm(), null)
}

function openEdit(item: Item) {
  openStudio(
    {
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
      stickerY: item.card.sticker?.y ?? 36,
      stickerWidth: item.card.sticker?.width ?? 34,
      stickerRotate: item.card.sticker?.rotate ?? 0,
    },
    item,
  )
}

async function requestCloseEditor() {
  if (saving.value) return
  if (editorDirty.value) {
    const ok = await confirmDialog({
      title: '放弃未保存的更改？',
      message: '当前友链尚未保存，返回列表后修改将丢失。',
      confirmText: '放弃并返回',
      cancelText: '继续编辑',
      confirmColor: 'warning',
    })
    if (!ok) return
  }
  editorOpen.value = false
}

/** 把表单收敛为 API 需要的结构，description 保留空串以便编辑时可清空 */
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
      x: Number(f.stickerX) || 0,
      y: Number(f.stickerY) || 0,
      width: clamp(Number(f.stickerWidth) || 34, 5, 100),
      ...(Number(f.stickerRotate) ? { rotate: Number(f.stickerRotate) } : {}),
    }
  }
  return {
    name: f.name.trim(),
    url: normalizeUrl(f.url),
    description: f.description.trim(),
    card,
  }
}

async function save(andContinue = false) {
  if (saving.value || !canSubmit.value) return
  saveNext.value = andContinue
  saving.value = true
  try {
    const res = editing.value
      ? await api['friend-links'][':id'].$put({
          param: { id: editing.value.id },
          json: buildPayload(),
        })
      : await api['friend-links'].$post({
          json: { ...buildPayload(), sortOrder: list.value.length },
        })
    if (res.ok) {
      toast.success(editing.value ? '友链已更新' : '友链已创建')
      await load()
      if (andContinue && !editing.value) {
        const fresh = emptyForm()
        form.value = fresh
        initialSnapshot.value = JSON.stringify(fresh)
        showDetailColors.value = false
        stickerSelected.value = false
        nextTick(() => nameFieldRef.value?.focus())
      } else {
        initialSnapshot.value = JSON.stringify(form.value)
        editorOpen.value = false
      }
    } else {
      toast.error(await extractErrorMessage(res, editing.value ? '友链更新失败' : '友链创建失败'))
    }
  } catch {
    toast.error('网络异常，保存失败')
  } finally {
    saving.value = false
    saveNext.value = false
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
  try {
    const res = await api['friend-links'][':id'].$delete({ param: { id: item.id } })
    if (res.ok) {
      toast.success('友链已删除')
      await load()
    } else {
      toast.error(await extractErrorMessage(res, '删除失败'))
    }
  } catch {
    toast.error('网络异常，删除失败')
  }
}

function cancelSorting() {
  list.value = [...orderBackup.value]
  sorting.value = false
}

/** 进入拖拽排序模式；再次点击时一次性原子保存最新顺序 */
async function toggleSorting() {
  if (!sorting.value) {
    orderBackup.value = [...list.value]
    sorting.value = true
    return
  }
  savingOrder.value = true
  try {
    const res = await api['friend-links'].reorder.$put({
      json: { ids: list.value.map((entry) => entry.id) },
    })
    if (res.ok) {
      toast.success('排序已保存')
      sorting.value = false
      await load()
    } else {
      toast.error(await extractErrorMessage(res, '排序保存失败'))
    }
  } catch {
    toast.error('网络异常，排序保存失败')
  } finally {
    savingOrder.value = false
  }
}

function onKeydown(e: KeyboardEvent) {
  if (!editorOpen.value) return
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault()
    save(false)
  }
}

onMounted(() => {
  load()
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  onGestureEnd()
  window.removeEventListener('keydown', onKeydown)
})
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

.url-link {
  text-decoration: none;
}

.url-link:hover {
  text-decoration: underline;
  color: rgb(var(--v-theme-primary)) !important;
}

.clickable-row {
  cursor: pointer;
}

.sorting-row {
  cursor: grab;
}

/* ── 卡片工作台（左画布 + 右检查器） ── */
.studio-page {
  display: flex;
  flex-direction: column;
  height: calc(100vh - var(--v-layout-top, 56px));
  overflow: hidden;
}

.studio-topbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 16px;
}

.studio-body {
  display: flex;
  flex: 1;
  min-height: 0;
}

.studio-canvas {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24px;
  padding: 32px;
  transition: background-color 0.18s ease;
}

.studio-canvas--light {
  background: #eceef2;
}

.studio-canvas--dark {
  background: #14161b;
}

.studio-inspector {
  width: 360px;
  flex-shrink: 0;
  overflow-y: auto;
  border-left: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: rgb(var(--v-theme-background));
}

.inspector-section {
  padding: 16px;
}

.inspector-label {
  font-size: 0.78rem;
  font-weight: 600;
  opacity: 0.65;
  margin-bottom: 10px;
}

.sub-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  user-select: none;
}

.color-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.transform-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

/* ── 实时预览卡：与前台 FriendLinkCard 一致（409x181） ── */
.preview-card {
  position: relative;
  width: 100%;
  max-width: 409px;
  aspect-ratio: 409 / 181;
  border-radius: 16px;
  overflow: hidden;
  user-select: none;
  box-shadow: rgba(0, 0, 0, 0.14) 0 10px 28px;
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
  pointer-events: none;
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
  cursor: text;
}

.preview-desc {
  font-size: 16px;
  line-height: 1.3;
  color: var(--fl-desc, rgba(255, 255, 255, 0.73));
  margin: 4px 0 0;
  cursor: text;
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
  cursor: text;
}

.preview-plain-desc {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--fl-desc, color-mix(in srgb, var(--fl-color) 72%, transparent));
  margin: 2px 0 0;
  text-align: center;
  cursor: text;
}

/* ── 贴纸操纵层 ── */
.sticker-box {
  position: absolute;
  z-index: 2;
  cursor: grab;
  touch-action: none;
}

.sticker-box:active {
  cursor: grabbing;
}

.sticker-box:hover,
.sticker-box--active {
  outline: 2px dashed rgba(76, 141, 255, 0.9);
  outline-offset: 2px;
  border-radius: 6px;
}

.sticker-img {
  display: block;
  width: 100%;
  height: auto;
  pointer-events: none;
}

.sticker-handle {
  position: absolute;
  border: 0;
  padding: 0;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.32);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.12s ease;
}

.sticker-box:hover .sticker-handle,
.sticker-box--active .sticker-handle {
  opacity: 1;
}

.sticker-handle--resize {
  right: 2px;
  bottom: 2px;
  width: 14px;
  height: 14px;
  cursor: nwse-resize;
}

.sticker-handle--rotate {
  left: 50%;
  top: 2px;
  transform: translateX(-50%);
  width: 20px;
  height: 20px;
  cursor: grab;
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
  cursor: text;
}

.preview-card.style-solid .preview-url-bar {
  background: var(--fl-bar, rgba(255, 255, 255, 0.24));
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
}

@media (max-width: 960px) {
  .studio-page {
    height: auto;
    overflow: visible;
  }

  .studio-body {
    flex-direction: column;
  }

  .studio-inspector {
    width: 100%;
    border-left: none;
    border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  }
}
</style>
