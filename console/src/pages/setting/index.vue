<template>
  <div class="console-page console-page--with-fab">
    <div class="console-page-header">
      <div>
        <div class="d-flex align-center ga-2">
          <div class="console-page-title">站点设置</div>
          <v-chip v-if="isDirty" size="x-small" color="warning" variant="tonal">
            有未保存修改
          </v-chip>
        </div>
        <div class="console-page-subtitle">配置博客前台的展示内容、主题色与文案</div>
      </div>

      <div class="d-flex align-center ga-2">
        <v-btn
          v-if="isDirty"
          variant="text"
          size="small"
          prepend-icon="mdi-restore"
          @click="resetForm"
        >
          撤销修改
        </v-btn>
        <v-btn
          variant="text"
          size="small"
          prepend-icon="mdi-open-in-new"
          :href="frontUrl('/')"
          target="_blank"
          rel="noopener noreferrer"
        >
          查看前台
        </v-btn>
      </div>
    </div>

    <v-btn
      :color="saveResultColor"
      :loading="saving"
      :disabled="loading || loadFailed || (!isDirty && saveResult === null)"
      class="save-fab"
      elevation="4"
      @click="save"
    >
      <template #prepend>
        <v-icon v-if="saveResult === 'ok'">mdi-check</v-icon>
        <v-icon v-else-if="saveResult === 'fail'">mdi-close</v-icon>
        <v-icon v-else>mdi-content-save-outline</v-icon>
      </template>
      {{ isDirty ? '保存修改' : '已保存' }}
      <template #append>
        <span class="text-caption ml-1" style="opacity: 0.78">Ctrl+S</span>
      </template>
    </v-btn>

    <v-divider />

    <v-progress-linear v-if="loading" indeterminate class="mt-1" />
    <v-alert v-else-if="loadFailed" type="error" variant="tonal" class="mt-4">
      站点配置加载失败，已禁止保存，请刷新后重试。
    </v-alert>

    <div v-else class="mt-2">
      <v-tabs v-model="tab" color="primary" density="comfortable">
        <v-tab value="basic" prepend-icon="mdi-web">基本信息</v-tab>
        <v-tab value="hero" prepend-icon="mdi-image-outline">首页</v-tab>
        <v-tab value="nav" prepend-icon="mdi-menu">导航</v-tab>
        <v-tab value="footer" prepend-icon="mdi-page-layout-footer">页脚</v-tab>
        <v-tab value="sidebar" prepend-icon="mdi-account-box-outline">侧边栏</v-tab>
        <v-tab value="messages" prepend-icon="mdi-message-text-outline">页面文案</v-tab>
        <v-tab value="advanced" prepend-icon="mdi-code-tags">高级</v-tab>
      </v-tabs>

      <v-divider class="mb-6" />

      <v-window v-model="tab" class="setting-window">
        <!-- 基本信息 -->
        <v-window-item value="basic">
          <div class="section-header">
            <div class="text-subtitle-2">站点信息</div>
            <div class="text-caption text-medium-emphasis">用于浏览器标题与站点各处的默认署名</div>
          </div>
          <v-text-field v-model="form.siteName" label="站点名称" />

          <v-divider class="my-4" />

          <div class="section-header">
            <div class="text-subtitle-2">主题色</div>
            <div class="text-caption text-medium-emphasis">前台链接、激活态、未单独设色的分类/标签与评论发送按钮</div>
          </div>
          <ColorField
            v-model="form.renderUi.theme.accent"
            label="强调色"
            hint="6 位十六进制，例如 #3a6bff"
          />
        </v-window-item>

        <!-- 首页 Hero -->
        <v-window-item value="hero">
          <div class="section-header">
            <div class="text-subtitle-2">首页 Hero</div>
            <div class="text-caption text-medium-emphasis">首页顶部大图区域的标题、副标题与背景</div>
          </div>
          <v-row dense>
            <v-col cols="12" md="6">
              <v-text-field v-model="form.renderUi.hero.title" label="主标题" />
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field v-model="form.renderUi.hero.subtitle" label="副标题" />
            </v-col>
          </v-row>
          <IconImageField v-model="form.renderUi.hero.backgroundUrl" label="背景图 URL" />

          <v-divider class="my-4" />

          <div class="section-header">
            <div class="text-subtitle-2">标题高亮</div>
            <div class="text-caption text-medium-emphasis">主标题中需要着重显示的文字片段及其颜色</div>
          </div>
          <v-row dense>
            <v-col cols="12" md="6">
              <v-text-field v-model="form.renderUi.hero.accentText" label="高亮文字" />
            </v-col>
            <v-col cols="12" md="6">
              <ColorField v-model="form.renderUi.hero.accentColor" label="高亮颜色" />
            </v-col>
          </v-row>
        </v-window-item>

        <!-- 导航 -->
        <v-window-item value="nav">
          <div class="section-header">
            <div class="text-subtitle-2">品牌</div>
            <div class="text-caption text-medium-emphasis">导航栏左侧显示的品牌文案</div>
          </div>
          <v-text-field v-model="form.renderUi.nav.brandLabel" label="品牌文案" />

          <v-divider class="my-4" />

          <LinkListEditor
            v-model:links="form.renderUi.nav.links"
            title="导航项"
            subtitle="拖动左侧手柄可调整顺序"
          />
        </v-window-item>

        <!-- 页脚 -->
        <v-window-item value="footer">
          <div class="section-header">
            <div class="text-subtitle-2">署名</div>
            <div class="text-caption text-medium-emphasis">页脚左侧的署名展示方式</div>
          </div>

          <v-btn-toggle
            v-model="form.renderUi.footer.brand.type"
            mandatory
            color="primary"
            density="comfortable"
            class="mb-4"
          >
            <v-btn value="text" prepend-icon="mdi-format-text">文字</v-btn>
            <v-btn value="image" prepend-icon="mdi-image-outline">图片</v-btn>
          </v-btn-toggle>

          <template v-if="form.renderUi.footer.brand.type === 'text'">
            <v-row dense>
              <v-col cols="12" md="6">
                <v-text-field
                  v-model="form.renderUi.footer.brand.text"
                  label="署名文字"
                  hint="留空时使用站点名称"
                  persistent-hint
                />
              </v-col>
              <v-col cols="12" md="6">
                <ColorField
                  v-model="form.renderUi.footer.brand.color"
                  label="文字颜色"
                  hint="留空时使用默认颜色"
                  resettable
                />
              </v-col>
            </v-row>
          </template>
          <IconImageField
            v-else
            v-model="form.renderUi.footer.brand.imageUrl"
            label="署名图片 URL"
            hint="建议使用高度约 32px 的透明背景图片"
            persistent-hint
          />

          <v-text-field v-model="form.footerText" label="底部署名" class="mt-2" />

          <v-divider class="my-4" />

          <div class="d-flex align-center justify-space-between">
            <div>
              <div class="text-subtitle-2">顶部彩条</div>
              <div class="text-caption text-medium-emphasis">在页脚顶部显示一条渐变色带</div>
            </div>
            <v-switch
              v-model="form.renderUi.footer.gradientBar.enabled"
              color="primary"
              hide-details
              density="compact"
              inset
              class="flex-grow-0"
            />
          </div>

          <v-expand-transition>
            <div v-if="form.renderUi.footer.gradientBar.enabled" class="mt-3">
              <v-select
                v-model="form.renderUi.footer.gradientBar.preset"
                :items="gradientPresetOptions"
                item-title="label"
                item-value="value"
                label="彩条样式"
              >
                <template #selection="{ item }">
                  <div class="d-flex align-center ga-3">
                    <div class="gradient-chip" :style="{ background: gradientPresetCss[item.raw.value] }" />
                    <span>{{ item.title }}</span>
                  </div>
                </template>
                <template #item="{ item, props: itemProps }">
                  <v-list-item v-bind="itemProps">
                    <template #prepend>
                      <div class="gradient-chip mr-4" :style="{ background: gradientPresetCss[item.raw.value] }" />
                    </template>
                  </v-list-item>
                </template>
              </v-select>
              <div
                class="gradient-preview"
                :style="{ background: gradientPresetCss[form.renderUi.footer.gradientBar.preset] }"
              />
            </div>
          </v-expand-transition>

          <v-divider class="my-4" />

          <LinkListEditor
            v-model:links="form.renderUi.footer.links"
            title="页脚链接"
            subtitle="拖动左侧手柄可调整顺序"
          />
        </v-window-item>

        <!-- 侧边栏 -->
        <v-window-item value="sidebar">
          <div class="section-header">
            <div class="text-caption text-medium-emphasis">拖动各卡片左侧手柄可调整前台的显示顺序</div>
          </div>

          <draggable
            v-model="form.renderUi.sidebar.cardOrder"
            :item-key="(key: string) => key"
            handle=".drag-handle"
          >
            <template #item="{ element, index }">
              <div>
                <v-divider v-if="index > 0" class="my-4" />

                <!-- 资料卡 -->
                <template v-if="element === 'profile'">
                  <div class="d-flex align-center justify-space-between">
                    <div class="d-flex align-center ga-2">
                      <v-icon class="drag-handle text-medium-emphasis" size="small" style="cursor: grab">mdi-drag-vertical</v-icon>
                      <div>
                        <div class="text-subtitle-2">资料卡</div>
                        <div class="text-caption text-medium-emphasis">头像、昵称、简介与勋章</div>
                      </div>
                    </div>
                    <v-switch
                      v-model="form.renderUi.sidebar.cards.profile"
                      color="primary"
                      hide-details
                      density="compact"
                      inset
                      class="flex-grow-0"
                    />
                  </div>
                  <v-expand-transition>
                    <div v-if="form.renderUi.sidebar.cards.profile" class="mt-3">
                      <v-row dense>
                        <v-col cols="12" md="6">
                          <v-text-field v-model="form.nickname" label="昵称" />
                        </v-col>
                        <v-col cols="12" md="6">
                          <IconImageField v-model="form.avatarUrl" label="头像 URL" />
                        </v-col>
                      </v-row>
                      <v-textarea v-model="form.description" label="简短介绍" rows="3" auto-grow />
                      <BadgeListEditor
                        v-model:badges="form.renderUi.sidebar.badges"
                        title="勋章"
                        subtitle="显示在资料卡下方的小图片，建议使用高度约 32px 的徽章图（如 shields.io）"
                      />
                    </div>
                  </v-expand-transition>
                </template>

                <!-- Now Playing -->
                <template v-else-if="element === 'nowPlaying'">
                  <div class="d-flex align-center justify-space-between">
                    <div class="d-flex align-center ga-2">
                      <v-icon class="drag-handle text-medium-emphasis" size="small" style="cursor: grab">mdi-drag-vertical</v-icon>
                      <div>
                        <div class="text-subtitle-2">音乐卡片</div>
                        <div class="text-caption text-medium-emphasis">Now Playing 音乐模块</div>
                      </div>
                    </div>
                    <v-switch
                      v-model="form.renderUi.sidebar.cards.nowPlaying"
                      color="primary"
                      hide-details
                      density="compact"
                      inset
                      class="flex-grow-0"
                    />
                  </div>
                  <v-expand-transition>
                    <div v-if="form.renderUi.sidebar.cards.nowPlaying" class="mt-3">
                      <v-text-field v-model="form.renderUi.sidebar.nowPlayingLabel" label="Now Playing 标题" />
                      <PlaylistEditor
                        v-model:tracks="form.renderUi.sidebar.playlist"
                        title="歌单"
                        subtitle="卡片内可播放/切换的歌曲列表，未设置封面时使用头像"
                      />
                    </div>
                  </v-expand-transition>
                </template>

                <!-- 推荐卡片 -->
                <template v-else-if="element === 'featuredLink'">
                  <div class="d-flex align-center justify-space-between">
                    <div class="d-flex align-center ga-2">
                      <v-icon class="drag-handle text-medium-emphasis" size="small" style="cursor: grab">mdi-drag-vertical</v-icon>
                      <div>
                        <div class="text-subtitle-2">推荐卡片</div>
                        <div class="text-caption text-medium-emphasis">侧边栏底部的推荐链接卡片</div>
                      </div>
                    </div>
                    <v-switch
                      v-model="form.renderUi.sidebar.cards.featuredLink"
                      color="primary"
                      hide-details
                      density="compact"
                      inset
                      class="flex-grow-0"
                    />
                  </div>
                  <v-expand-transition>
                    <div v-if="form.renderUi.sidebar.cards.featuredLink" class="mt-3">
                      <v-row dense>
                        <v-col cols="12" md="6">
                          <v-text-field v-model="form.renderUi.sidebar.featuredLink.title" label="推荐卡片标题" />
                        </v-col>
                        <v-col cols="12" md="6">
                          <v-text-field v-model="form.renderUi.sidebar.featuredLink.description" label="推荐卡片描述" />
                        </v-col>
                      </v-row>
                    </div>
                  </v-expand-transition>
                </template>

                <!-- 标签池 -->
                <template v-else-if="element === 'tagPool'">
                  <div class="d-flex align-center justify-space-between">
                    <div class="d-flex align-center ga-2">
                      <v-icon class="drag-handle text-medium-emphasis" size="small" style="cursor: grab">mdi-drag-vertical</v-icon>
                      <div>
                        <div class="text-subtitle-2">标签池卡片</div>
                        <div class="text-caption text-medium-emphasis">
                          展示各分类与标签及其文章数量，颜色在「分类、标签与系列」页面配置
                        </div>
                      </div>
                    </div>
                    <v-switch
                      v-model="form.renderUi.sidebar.cards.tagPool"
                      color="primary"
                      hide-details
                      density="compact"
                      inset
                      class="flex-grow-0"
                    />
                  </div>
                </template>

                <!-- 文章目录 -->
                <template v-else-if="element === 'toc'">
                  <div class="d-flex align-center justify-space-between">
                    <div class="d-flex align-center ga-2">
                      <v-icon class="drag-handle text-medium-emphasis" size="small" style="cursor: grab">mdi-drag-vertical</v-icon>
                      <div>
                        <div class="text-subtitle-2">文章目录卡片</div>
                        <div class="text-caption text-medium-emphasis">
                          仅文章页显示：目录、阅读进度与点赞
                        </div>
                      </div>
                    </div>
                    <v-switch
                      v-model="form.renderUi.sidebar.cards.toc"
                      color="primary"
                      hide-details
                      density="compact"
                      inset
                      class="flex-grow-0"
                    />
                  </div>
                </template>
              </div>
            </template>
          </draggable>
        </v-window-item>

        <!-- 页面文案 -->
        <v-window-item value="messages">
          <div class="section-header">
            <div class="text-subtitle-2">归档页</div>
            <div class="text-caption text-medium-emphasis">归档页面的标题与文章计数文案</div>
          </div>
          <v-row dense>
            <v-col cols="12" md="6">
              <v-text-field v-model="form.renderUi.pages.archive.title" label="归档页标题" />
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field
                v-model="form.renderUi.pages.archive.countTemplate"
                label="归档页计数模板"
                hint="使用 {{count}} 作为文章数量占位符"
                persistent-hint
              />
            </v-col>
          </v-row>

          <v-divider class="my-4" />

          <div class="d-flex align-center justify-space-between">
            <div>
              <div class="text-subtitle-2">年份图片</div>
              <div class="text-caption text-medium-emphasis">
                归档页中匹配到的年份将以图片代替文字显示，建议使用高度约 48px 的透明背景图片
              </div>
            </div>
            <v-btn variant="text" color="primary" size="small" @click="addYearImage">
              <v-icon start>mdi-plus</v-icon>
              添加
            </v-btn>
          </div>

          <div
            v-if="!form.renderUi.pages.archive.yearImages.length"
            class="text-center text-caption text-medium-emphasis py-6"
          >
            暂无年份图片，点击右上角「添加」创建
          </div>

          <div
            v-for="(item, index) in form.renderUi.pages.archive.yearImages"
            :key="getStableKey(item)"
            class="d-flex align-center ga-2 py-1 mt-1"
          >
            <v-text-field
              v-model="item.year"
              label="年份"
              density="compact"
              hide-details
              style="max-width: 140px"
            />
            <IconImageField v-model="item.imageUrl" label="图片 URL" density="compact" hide-details />
            <v-tooltip text="删除" location="top">
              <template #activator="{ props: tip }">
                <v-btn v-bind="tip" icon variant="text" size="small" @click="removeYearImage(index)">
                  <v-icon size="small">mdi-delete-outline</v-icon>
                </v-btn>
              </template>
            </v-tooltip>
          </div>

          <v-divider class="my-4" />

          <div class="section-header">
            <div class="text-subtitle-2">提示文案</div>
            <div class="text-caption text-medium-emphasis">各类空状态与错误提示的显示文字</div>
          </div>
          <v-row dense>
            <v-col cols="12" md="6">
              <v-text-field v-model="form.renderUi.messages.noPosts" label="文章列表空状态" />
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field v-model="form.renderUi.messages.postNotFound" label="文章不存在提示" />
            </v-col>
          </v-row>
        </v-window-item>

        <!-- 高级 -->
        <v-window-item value="advanced">
          <div class="section-header">
            <div class="text-subtitle-2">自定义 HTML</div>
            <div class="text-caption text-medium-emphasis">
              注入到前台页面 &lt;head&gt; 中的 HTML 片段，可用于统计脚本、字体或自定义样式
            </div>
          </div>
          <v-textarea
            v-model="form.customHtml"
            label="自定义 HTML"
            rows="10"
            auto-grow
            class="code-input"
          />
        </v-window-item>
      </v-window>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { toast } from 'vue-sonner'
import draggable from 'vuedraggable'
import type { SidebarCardKey, SiteConfig } from '@server/lib/site-config-schema'
import ColorField from '../../components/form/ColorField.vue'
import IconImageField from '../../components/form/IconImageField.vue'
import LinkListEditor from '../../components/form/LinkListEditor.vue'
import BadgeListEditor from '../../components/form/BadgeListEditor.vue'
import PlaylistEditor from '../../components/form/PlaylistEditor.vue'
import { useUnsavedGuard } from '../../composables/useUnsavedGuard'
import { extractErrorMessage, frontUrl, getStableKey } from '../../lib/format'
import { api } from '../../server'

type GradientPreset = 'rainbow' | 'accent' | 'sunset' | 'ocean' | 'aurora' | 'candy' | 'mtf' | 'mtf-soft'

const gradientPresetOptions: { label: string; value: GradientPreset }[] = [
  { label: '彩虹（多彩）', value: 'rainbow' },
  { label: '主题色（单色渐变）', value: 'accent' },
  { label: '日落（橙红紫）', value: 'sunset' },
  { label: '海洋（青蓝）', value: 'ocean' },
  { label: '极光（绿蓝紫）', value: 'aurora' },
  { label: '糖果（粉黄青）', value: 'candy' },
  { label: 'MTF（蓝粉白）', value: 'mtf' },
  { label: 'MTF 柔和（蓝紫粉）', value: 'mtf-soft' },
]

const DEFAULT_THEME_ACCENT = '#3a6bff'
const THEME_ACCENT_HEX = /^#[0-9a-fA-F]{6}$/

/**
 * 页脚「主题色」彩条预览，两端透明度跟随当前表单强调色。
 * @param accent 主题色 hex
 * @returns 与前台 Footer accent preset 一致的 CSS 渐变
 */
function accentGradientCss(accent: string) {
  const color = THEME_ACCENT_HEX.test(accent) ? accent : DEFAULT_THEME_ACCENT
  return `linear-gradient(90deg, color-mix(in srgb, ${color} 15%, transparent) 0%, ${color} 50%, color-mix(in srgb, ${color} 15%, transparent) 100%)`
}

function createDefaultForm() {
  return {
    siteName: '',
    nickname: '',
    avatarUrl: '',
    description: '',
    footerText: '',
    customHtml: '',
    renderUi: {
      hero: {
        title: '',
        subtitle: '',
        backgroundUrl: '',
        accentText: '',
        accentColor: '',
      },
      nav: {
        brandLabel: '',
        links: [] as { label: string; href: string }[],
      },
      footer: {
        links: [] as { label: string; href: string }[],
        brand: {
          type: 'text' as 'text' | 'image',
          text: '',
          color: '',
          imageUrl: '',
        },
        gradientBar: {
          enabled: true,
          preset: 'rainbow' as GradientPreset,
        },
      },
      sidebar: {
        cards: {
          profile: true,
          nowPlaying: true,
          featuredLink: true,
          tagPool: true,
          toc: true,
        },
        cardOrder: ['profile', 'nowPlaying', 'featuredLink', 'tagPool', 'toc'] as SidebarCardKey[],
        nowPlayingLabel: '',
        playlist: [] as { title: string; audioUrl: string; coverUrl: string }[],
        featuredLink: {
          title: '',
          description: '',
        },
        badges: [] as { imageUrl: string; href: string; title: string; rounded: boolean }[],
      },
      pages: {
        archive: {
          title: '',
          countTemplate: '',
          yearImages: [] as { year: string; imageUrl: string }[],
        },
      },
      messages: {
        noPosts: '',
        postNotFound: '',
      },
      theme: {
        accent: DEFAULT_THEME_ACCENT,
      },
    },
  }
}

type SettingForm = ReturnType<typeof createDefaultForm>

/** 仅提取站点设置页管理的配置切片，避免覆盖个人页或评论审核配置 */
function pickSettingSlice(data: SiteConfig): SettingForm {
  return {
    siteName: data.siteName,
    nickname: data.nickname,
    avatarUrl: data.avatarUrl,
    description: data.description,
    footerText: data.footerText,
    customHtml: data.customHtml,
    renderUi: {
      hero: data.renderUi.hero,
      nav: data.renderUi.nav,
      footer: data.renderUi.footer,
      sidebar: data.renderUi.sidebar,
      pages: {
        archive: data.renderUi.pages.archive,
      },
      messages: data.renderUi.messages,
      theme: {
        accent: THEME_ACCENT_HEX.test(data.renderUi.theme?.accent)
          ? data.renderUi.theme.accent
          : DEFAULT_THEME_ACCENT,
      },
    },
  }
}

const loading = ref(false)
const loadFailed = ref(false)
const saving = ref(false)
const saveResult = ref<'ok' | 'fail' | null>(null)
const tab = ref('basic')
let saveResultTimer: ReturnType<typeof setTimeout> | undefined

const form = ref<SettingForm>(createDefaultForm())
const savedSnapshot = ref(JSON.stringify(createDefaultForm()))

const isDirty = computed(() => !loading.value && !loadFailed.value && JSON.stringify(form.value) !== savedSnapshot.value)

useUnsavedGuard(isDirty, '站点设置存在尚未保存的更改，确定要离开吗？')

const saveResultColor = computed(() => {
  if (saveResult.value === 'ok') return 'success'
  if (saveResult.value === 'fail') return 'error'
  return 'primary'
})

// 与 render/src/components/Footer.scss 中的 .footer-gradient-bar 各 preset 保持一致
const gradientPresetCss = computed<Record<GradientPreset, string>>(() => ({
  rainbow:
    'linear-gradient(90deg, #ff6b6b 0%, #ffd93d 18%, #6bcb77 36%, #3a6bff 54%, #0000af 72%, #9b59b6 90%, #ff6b6b 100%)',
  accent: accentGradientCss(form.value.renderUi.theme.accent),
  sunset: 'linear-gradient(90deg, #ff9a5a 0%, #ff5e62 50%, #c86dd7 100%)',
  ocean: 'linear-gradient(90deg, #36d1dc 0%, #3a6bff 60%, #0000af 100%)',
  aurora:
    'linear-gradient(90deg, #00c9a7 0%, #6bcb77 35%, #3a6bff 70%, #9b59b6 100%)',
  candy: 'linear-gradient(90deg, #ff9ac1 0%, #ffd93d 50%, #7ed6df 100%)',
  mtf: 'linear-gradient(90deg, #5bcefa 0%, #f5a9b8 25%, #ffffff 50%, #f5a9b8 75%, #5bcefa 100%)',
  'mtf-soft':
    'linear-gradient(90deg, #5bcefa 0%, #8fbdf9 30%, #c9b6f0 50%, #f0aed0 70%, #f5a9b8 100%)',
}))

async function load() {
  loading.value = true
  try {
    const res = await api['site-config'].$get()
    if (res.ok) {
      const data = (await res.json()) as SiteConfig
      const slice = pickSettingSlice(data)
      form.value = slice
      savedSnapshot.value = JSON.stringify(slice)
      loadFailed.value = false
    } else {
      loadFailed.value = true
    }
  } catch {
    loadFailed.value = true
  } finally {
    loading.value = false
  }
}

function resetForm() {
  form.value = JSON.parse(savedSnapshot.value) as SettingForm
  toast.info('已撤销未保存的修改')
}

function addYearImage() {
  form.value.renderUi.pages.archive.yearImages.push({ year: '', imageUrl: '' })
}

function removeYearImage(index: number) {
  form.value.renderUi.pages.archive.yearImages.splice(index, 1)
}

async function save() {
  if (saving.value || loading.value || loadFailed.value) return
  saving.value = true
  clearTimeout(saveResultTimer)
  saveResult.value = null

  const accent = form.value.renderUi.theme?.accent ?? ''
  const hex6 = accent.match(/^#([0-9a-fA-F]{6})(?:[0-9a-fA-F]{2})?$/)
  form.value.renderUi.theme = {
    accent: hex6 ? `#${hex6[1]}` : DEFAULT_THEME_ACCENT,
  }

  try {
    const res = await api['site-config'].$put({ json: form.value })
    if (res.ok) {
      const updated = (await res.json()) as SiteConfig
      const slice = pickSettingSlice(updated)
      form.value = slice
      savedSnapshot.value = JSON.stringify(slice)
      saveResult.value = 'ok'
      toast.success('站点设置已保存')
    } else {
      saveResult.value = 'fail'
      toast.error(await extractErrorMessage(res, '保存失败'))
    }
  } catch {
    saveResult.value = 'fail'
    toast.error('网络异常，保存失败')
  } finally {
    saving.value = false
    saveResultTimer = setTimeout(() => { saveResult.value = null }, 2000)
  }
}

function onKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault()
    save()
  }
}

onMounted(() => {
  load()
  window.addEventListener('keydown', onKeydown)
})
onUnmounted(() => {
  clearTimeout(saveResultTimer)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped>
.save-fab {
  position: fixed;
  right: 28px;
  bottom: 28px;
  z-index: 10;
}

.setting-window {
  max-width: 960px;
}

.section-header {
  margin-bottom: 12px;
}

.gradient-chip {
  width: 48px;
  height: 12px;
  border-radius: 6px;
  flex-shrink: 0;
}

.gradient-preview {
  height: 4px;
  border-radius: 2px;
}

.code-input :deep(textarea) {
  font-family: ui-monospace, 'Cascadia Code', Consolas, monospace;
  font-size: 13px;
}

@media (max-width: 600px) {
  .save-fab {
    right: 16px;
    bottom: 16px;
  }
}
</style>
