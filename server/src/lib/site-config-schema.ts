import { z } from 'zod/v4'

const DEFAULT_HERO_BG =
  'https://monika.jkloli.net/image_bed/d033e22ae3-1761805189908-bd152bb8-5a30-4319-8b8c-cc6f068bd0f7.jpg?x-oss-process=image/format,webp'

const DEFAULT_AVATAR_URL =
  'https://monika.jkloli.net/image_bed/d033e22ae3-1774779242009-7b0a8797-79ef-4f15-b48d-81d50f77e28e.jpg'

export const siteLinkSchema = z.object({
  label: z.string().default(''),
  href: z.string().default(''),
})

export const featuredLinkSchema = z.object({
  title: z.string().default(''),
  description: z.string().default(''),
})

export const profileBadgeSchema = z.object({
  imageUrl: z.string().default(''),
  href: z.string().default(''),
  title: z.string().default(''),
  rounded: z.boolean().default(true),
})

/** 音乐卡片歌单中的一首歌 */
export const musicTrackSchema = z.object({
  title: z.string().default(''),
  audioUrl: z.string().default(''),
  coverUrl: z.string().default(''),
})

/** 侧边栏卡片标识，用于启用开关与排序 */
export const sidebarCardKeys = ['profile', 'nowPlaying', 'featuredLink', 'tagPool', 'toc'] as const

/** 侧边栏各卡片的启用开关 */
export const sidebarCardsSchema = z.object({
  profile: z.boolean().default(true),
  nowPlaying: z.boolean().default(true),
  featuredLink: z.boolean().default(true),
  tagPool: z.boolean().default(true),
  toc: z.boolean().default(true),
})

const DEFAULT_SIDEBAR_CARDS = {
  profile: true,
  nowPlaying: true,
  featuredLink: true,
  tagPool: true,
  toc: true,
}

const DEFAULT_SIDEBAR_CARD_ORDER = [...sidebarCardKeys]

/**
 * 侧边栏卡片顺序。
 * 解析时会去重并补全缺失的卡片，保证结果恰好包含全部卡片各一次。
 */
export const sidebarCardOrderSchema = z
  .array(z.enum(sidebarCardKeys))
  .default(DEFAULT_SIDEBAR_CARD_ORDER)
  .transform((order) => {
    const unique = order.filter((key, i) => order.indexOf(key) === i)
    const missing = sidebarCardKeys.filter((key) => !unique.includes(key))
    return [...unique, ...missing]
  })

const DEFAULT_HERO = {
  title: 'Kilokite Blog',
  subtitle: '后来喝中药调好了',
  backgroundUrl: DEFAULT_HERO_BG,
  accentText: 'o',
  accentColor: '#ffea00',
}

const DEFAULT_NAV_LINKS = [
  { label: '首页', href: '/' },
  { label: '归档', href: '/archive' },
  { label: '友链', href: '/friends' },
  { label: '关于', href: '/' },
]

const DEFAULT_FOOTER_LINKS = [
  { label: '随便看看', href: '/' },
  { label: '站点地图', href: '/' },
  { label: '友情链接', href: '/friends' },
  { label: '归档', href: '/archive' },
]

export const footerGradientPresets = [
  'rainbow',
  'accent',
  'sunset',
  'ocean',
  'aurora',
  'candy',
  'mtf',
  'mtf-soft',
] as const

export const footerBrandSchema = z.object({
  // text: 显示文字（留空回退站点名）；image: 显示 imageUrl 指向的图片
  type: z.enum(['text', 'image']).default('text'),
  text: z.string().default(''),
  color: z.string().default(''),
  imageUrl: z.string().default(''),
})

export const footerGradientBarSchema = z.object({
  enabled: z.boolean().default(true),
  preset: z.enum(footerGradientPresets).default('rainbow'),
})

const DEFAULT_FOOTER_BRAND = {
  type: 'text' as const,
  text: '',
  color: '',
  imageUrl: '',
}

const DEFAULT_FOOTER_GRADIENT_BAR = {
  enabled: true,
  preset: 'rainbow' as const,
}

const DEFAULT_FEATURED_LINK = {
  title: '美少女万华镜',
  description: '你所热爱的就是你的生活',
}

/** 归档页中用图片替代文字显示的年份 */
export const archiveYearImageSchema = z.object({
  year: z.string().default(''),
  imageUrl: z.string().default(''),
})

const DEFAULT_ARCHIVE_PAGE = {
  title: '归档',
  countTemplate: '共 {{count}} 篇文章',
  yearImages: [] as z.infer<typeof archiveYearImageSchema>[],
}

export const profileItemSchema = z.object({
  symbol: z.string(),
  color: z.string(),
  title: z.string(),
  description: z.string(),
  link: z.string(),
  // 可选封面图，配置后卡片展示为带图片的宽版样式
  imageUrl: z.string().default(''),
})

export const profileTagSchema = z.object({
  symbol: z.string(),
  text: z.string(),
  color: z.string(),
})

/** 个人页「专栏」卡片，label 为标题上方的角标文字（如 "128 篇文章"） */
export const profileColumnSchema = z.object({
  label: z.string().default(''),
  title: z.string().default(''),
  description: z.string().default(''),
  imageUrl: z.string().default(''),
  link: z.string().default(''),
})

export const profileContentBlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('item-list'), items: z.array(profileItemSchema) }),
  z.object({ type: z.literal('tag-list'), tags: z.array(profileTagSchema) }),
  z.object({ type: z.literal('title'), text: z.string() }),
  z.object({ type: z.literal('column-list'), columns: z.array(profileColumnSchema) }),
])

const DEFAULT_PROFILE_PAGE = {
  backgroundUrl: '',
  description: '',
  content: [] as z.infer<typeof profileContentBlockSchema>[],
}

const DEFAULT_MESSAGES = {
  noPosts: 'No posts yet.',
  postNotFound: 'Post not found.',
}

export const DEFAULT_THEME_ACCENT = '#3a6bff'

const THEME_ACCENT_HEX = /^#[0-9a-fA-F]{6}$/

/** 是否为可写入 --accent 的 6 位 hex 主题色 */
export function isThemeAccentHex(value: string): boolean {
  return THEME_ACCENT_HEX.test(value)
}

const DEFAULT_THEME = {
  accent: DEFAULT_THEME_ACCENT,
}

const DEFAULT_COMMENTS = {
  moderation: 'instant' as const,
}

const DEFAULT_RENDER_UI = {
  hero: DEFAULT_HERO,
  nav: {
    brandLabel: 'Kilokite',
    links: DEFAULT_NAV_LINKS,
  },
  footer: {
    links: DEFAULT_FOOTER_LINKS,
    brand: DEFAULT_FOOTER_BRAND,
    gradientBar: DEFAULT_FOOTER_GRADIENT_BAR,
  },
  sidebar: {
    cards: DEFAULT_SIDEBAR_CARDS,
    cardOrder: DEFAULT_SIDEBAR_CARD_ORDER,
    nowPlayingLabel: 'Now Playing',
    playlist: [] as z.infer<typeof musicTrackSchema>[],
    featuredLink: DEFAULT_FEATURED_LINK,
    badges: [] as z.infer<typeof profileBadgeSchema>[],
  },
  pages: {
    archive: DEFAULT_ARCHIVE_PAGE,
    profile: DEFAULT_PROFILE_PAGE,
  },
  messages: DEFAULT_MESSAGES,
  theme: DEFAULT_THEME,
}

const heroSchema = z.object({
  title: z.string().default('Kilokite Blog'),
  subtitle: z.string().default('后来喝中药调好了'),
  backgroundUrl: z.string().default(DEFAULT_HERO_BG),
  accentText: z.string().default('o'),
  accentColor: z.string().default('#ffea00'),
})

const navSchema = z.object({
  brandLabel: z.string().default('Kilokite'),
  links: z.array(siteLinkSchema).default(DEFAULT_NAV_LINKS),
})

const footerSchema = z.object({
  links: z.array(siteLinkSchema).default(DEFAULT_FOOTER_LINKS),
  brand: footerBrandSchema.default(DEFAULT_FOOTER_BRAND),
  gradientBar: footerGradientBarSchema.default(DEFAULT_FOOTER_GRADIENT_BAR),
})

const sidebarSchema = z.object({
  cards: sidebarCardsSchema.default(DEFAULT_SIDEBAR_CARDS),
  cardOrder: sidebarCardOrderSchema,
  nowPlayingLabel: z.string().default('Now Playing'),
  playlist: z.array(musicTrackSchema).default([]),
  featuredLink: featuredLinkSchema.default(DEFAULT_FEATURED_LINK),
  badges: z.array(profileBadgeSchema).default([]),
})

const archivePageSchema = z.object({
  title: z.string().default('归档'),
  countTemplate: z.string().default('共 {{count}} 篇文章'),
  yearImages: z.array(archiveYearImageSchema).default([]),
})

const profilePageSchema = z.object({
  backgroundUrl: z.string().default(''),
  // 个人页左侧的简介文字，独立于全局 description
  description: z.string().default(''),
  content: z.array(profileContentBlockSchema).default([]),
})

const messagesSchema = z.object({
  noPosts: z.string().default('No posts yet.'),
  postNotFound: z.string().default('Post not found.'),
})

const themeSchema = z.object({
  accent: z.string().regex(THEME_ACCENT_HEX).default(DEFAULT_THEME_ACCENT),
})

const commentsConfigSchema = z.object({
  moderation: z.enum(['instant', 'review']).default('instant'),
})

export const renderUiSchema = z.object({
  hero: heroSchema.default(DEFAULT_HERO),
  nav: navSchema.default(DEFAULT_RENDER_UI.nav),
  footer: footerSchema.default(DEFAULT_RENDER_UI.footer),
  sidebar: sidebarSchema.default(DEFAULT_RENDER_UI.sidebar),
  pages: z.object({
    archive: archivePageSchema.default(DEFAULT_ARCHIVE_PAGE),
    profile: profilePageSchema.default(DEFAULT_PROFILE_PAGE),
  }).default(DEFAULT_RENDER_UI.pages),
  messages: messagesSchema.default(DEFAULT_MESSAGES),
  theme: themeSchema.default(DEFAULT_THEME),
}).default(DEFAULT_RENDER_UI)

export const siteConfigSchema = z.object({
  siteName: z.string().default('Kilokite Blog'),
  nickname: z.string().default('Kilokite'),
  avatarUrl: z.string().default(DEFAULT_AVATAR_URL),
  description: z.string().default('想吃人想吃人想吃人想吃人想吃'),
  footerText: z.string().default(''),
  customHtml: z.string().default(''),
  comments: commentsConfigSchema.default(DEFAULT_COMMENTS),
  renderUi: renderUiSchema,
})

/** 支持按子模块局部更新的站点配置 Patch Schema，与深度合并配合避免跨页覆盖 */
export const siteConfigPatchSchema = z.object({
  siteName: z.string().optional(),
  nickname: z.string().optional(),
  avatarUrl: z.string().optional(),
  description: z.string().optional(),
  footerText: z.string().optional(),
  customHtml: z.string().optional(),
  comments: commentsConfigSchema.partial().optional(),
  renderUi: z.object({
    hero: heroSchema.partial().optional(),
    nav: navSchema.partial().optional(),
    footer: z.object({
      links: z.array(siteLinkSchema).optional(),
      brand: footerBrandSchema.partial().optional(),
      gradientBar: footerGradientBarSchema.partial().optional(),
    }).optional(),
    sidebar: z.object({
      cards: sidebarCardsSchema.partial().optional(),
      cardOrder: sidebarCardOrderSchema.optional(),
      nowPlayingLabel: z.string().optional(),
      playlist: z.array(musicTrackSchema).optional(),
      featuredLink: featuredLinkSchema.partial().optional(),
      badges: z.array(profileBadgeSchema).optional(),
    }).optional(),
    pages: z.object({
      archive: archivePageSchema.partial().optional(),
      profile: profilePageSchema.partial().optional(),
    }).optional(),
    messages: messagesSchema.partial().optional(),
    theme: themeSchema.partial().optional(),
  }).optional(),
})

export type SiteConfigPatch = z.infer<typeof siteConfigPatchSchema>

export type SiteLink = z.infer<typeof siteLinkSchema>
export type FooterBrand = z.infer<typeof footerBrandSchema>
export type FooterGradientBar = z.infer<typeof footerGradientBarSchema>
export type FooterGradientPreset = (typeof footerGradientPresets)[number]
export type FeaturedLink = z.infer<typeof featuredLinkSchema>
export type ProfileBadge = z.infer<typeof profileBadgeSchema>
export type SidebarCards = z.infer<typeof sidebarCardsSchema>
export type SidebarCardKey = (typeof sidebarCardKeys)[number]
export type MusicTrack = z.infer<typeof musicTrackSchema>
export type ArchiveYearImage = z.infer<typeof archiveYearImageSchema>
export type ProfileItem = z.infer<typeof profileItemSchema>
export type ProfileTag = z.infer<typeof profileTagSchema>
export type ProfileColumn = z.infer<typeof profileColumnSchema>
export type ProfileContentBlock = z.infer<typeof profileContentBlockSchema>
export type RenderUiConfig = z.infer<typeof renderUiSchema>
export type SiteConfig = z.infer<typeof siteConfigSchema>

export const defaultSiteConfig = siteConfigSchema.parse({})
