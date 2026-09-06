# Render 设计参考

实现新组件时对照这里的尺寸和现有文件，不要另起体系。

## 颜色（`index.scss` `:root`）

| Token | 值 | 用途 |
|-------|----|------|
| `--bg` | `#f0f0f0` | 页底 |
| `--card-bg` | `#fff` | 主站卡片 |
| `--border` | `#e5e4e7` | 细线：页脚、文章 hr、表格、TOC 辅助线 |
| `--title-color` | `#191C1E` | 标题、强调字 |
| `--summary-color` | `#444651` | 正文、摘要、次级说明 |
| `--date-color` | `#757682` | 日期、版权、弱提示 |
| `--text` / `--text-h` | `#6b6375` / `#08060d` | 全局默认字 / 全局 h1–h2 |
| `--accent` | `#3a6bff` | 链接、激活、归档年号、列表 marker |
| `--accent-bg` | `rgba(58, 107, 255, 0.08)` | hover 底、引用块 |
| `--accent-border` | `rgba(58, 107, 255, 0.45)` | 链接下划线、hover 描边 |
| `--tag-color` | `#0000AF` | 分类 / 标签字色 |
| `--code-bg` | `#f4f3ec` | 行内 code |
| `--shadow` | `rgba(0,0,0,.05) 0 10px 15px -3px, rgba(0,0,0,.02) 0 0 20px` | 已不用；卡片 hover 不加阴影 |
| `--social-bg` | `rgba(244, 243, 236, 0.5)` | 少用 |

硬编码例外：点赞 `#ff6699`；NowPlaying / 导航白字 `#FBFBFB` / `#fff`；代码块 `#242424` + Catppuccin Mocha token；友链 / CTA 由站点配置或设计稿色驱动。

## 字号速查

| 元素 | 字号 | 字重 | 其他 |
|------|------|------|------|
| 全局根 | 18 / 16@1024 | 400 | 行高 145%，字距 0.18px |
| 全局 h1 / h2 | 56→36 / 24→20 | 500 | 少直接用；页面自管标题 |
| 筛选 Hero 标题 | 43→34→28 | 900 | Noto Serif SC，白色 |
| 文章 / 归档页标题 | 32 | 700 | 字距 -0.3px |
| PostCard 标题 | 29→20 | 700 | 行高 1.2 |
| 侧栏人名 | 22 | 700 | 单行省略 |
| 导航品牌 / 链 | 22 / 16 | 700 | 白；滚动后 `#191c1e` |
| 封面卡摘要 | 16 | 400 | Inter，行高 1.625，最多 5 行 |
| 文章正文 | 16→15 | 400 | 行高 1.85 |
| 侧栏 / 标签池 | 13–14 | 400–600 | |
| 元信息 | 12 | 700 / 日期 400 | uppercase，字距 0.15–0.18em |
| 页脚链接 | 12 | 700 | 同上 |
| 页脚版权 | 13 | 400 | `--date-color` |

## 栅格与 Hero

```
桌面 >1024   内容 1200    主+侧 1fr+320    gap 32    Hero 635
平板 ≤1024   单列         padding 20       gap 24    Hero 480
手机 ≤640    padding 12                              Hero 380
```

Hero 叠法（`App.scss`，导航 54px）：

| class | 上叠量 桌面 / 板 / 手机 | 用途 |
|-------|-------------------------|------|
| `layout-default` | 219 / 160 / 120 | 首页、归档 |
| `layout-detail` | 316 / 250 / 200 | 文章 |
| `layout-compact` | Hero 改为 320/280/240，居中标题隐藏 | 分类、标签、系列、友链 |
| `layout-profile` | 内容贴满视口减导航，藏页脚 | 个人页 |

`layout-compact` 的页内标题用 `.filtered-hero`（高度 = compact Hero − 54），白字左对齐压在背景上。

## 导航

- 高 54px，左右 25px，透明。
- 滚过 8px：`rgba(228,228,228,0.63)` + `blur(10px)`，文字改 `#191c1e`。
- 文章页下滚累计 200px：`--compact`（高 38px）。
- 交互：字与图标 `opacity: 0.8`，不要下划线、不要底栏指示条。

## 页脚

白底；默认同色顶边，启用彩条则去掉顶边。彩条 4px，preset 来自 `renderUi.footer.gradientBar`。内宽仍 1200，padding `36px 48px 28px`。

## 主站卡片配方

对照文件，复制结构而不是目测。

**PostCard**（`components/PostCard`）  
`padding: 25px; gap: 15px; radius: 17px; max-height: 270px`。左文右图；有封面时固定高 270。封面 `269×stretch`、图 `radius: 9px`。手机 `column-reverse`、封面高 180。

**ProfileCard**（侧栏）  
`padding: 24px; radius: 17px`。头像 64、圆角 12。勋章高 32，hover 上移 2px。

**TagPoolCard**  
`padding: 22px 24px; radius: 17px`。标签 pill：`5px 11px`、圆角 9，底 `color-mix(var(--tag-c) 9%)`，hover 18%。计数用 `--mono` 11px。

**PostAsideCard**（文章侧栏）  
`padding: 16px; radius: 16px`，**无 hover 阴影**。TOC 无间隙以保证左侧辅助线连续；激活 `--accent` + 600。点赞轮廓心，liked 填充 `#ff6699`。

**LinkCard**  
`padding: 16px; radius: 16px`，背景来自 props（默认 `#FF6699`），白字。不要加 `--card-bg`。

**NowPlayingCard**  
高 96、圆角 16。封面 + 底渐变保证字可读。控件圆形、半透明白。

**文章卡**（`PostDetail` `.article-card`）  
圆角 16、overflow hidden。头 `32px 32px 0`，正文底 48。封面 16:9、左右与头同宽、圆角 16。

**归档容器**  
圆角 17，`padding: 48px 56px 56px`。年号 40px / 700 / `--accent`，或 `yearImages`。行 `8px 12px`、圆角 8，hover `--accent-bg`。日期等宽 `--mono`。

**友链卡**（高 181、圆角 16）  
`style-solid` 色底 + 60 方头像；`style-plain` 白底 + 40px/900 主题色大字。底栏高 30；有背景图时毛玻璃。CTA / 色点面板同高，不要改成主站白卡比例。

**评论**（`components/CommentSection`）  
白卡、圆角 16、无阴影。标题：`MessageSquare` 24 +「评论」20/700。表单在列表上方：灰底 `#f3f4f6` 文本框（高 109、圆角 16，占位「你所热爱的，就是你的生活」）。发送是右侧蓝胶囊 `#1c64ff`（92×37）；点一次滑到左侧变宽并露出「就这样」，右侧淡入名字/邮箱/网站胶囊；再点发表后输入框原地淡出，按钮滑回。行：48 方头像（回复 40，圆角 12）+ 名 14/700 / 时刻 12 Work Sans / hover 才出现的「回复」。正文 15/1.65。楼与楼 gap 16，行 padding 12（回复 8）。回复回复时用三角箭头 `A ▶ B`，不要 `@`。楼中楼左缩 32。头像走 Gravatar（`emailHash`，`d=404`），失败或无邮箱用灰底 + `User` 图标。公开接口不回邮箱明文。

**空状态**  
同圆角白底、居中、lucide 32 + 一句 `--summary-color`。评论区空状态仅一行「暂无评论」，左对齐。

## 文章正文

只改 `PostDetail.scss` `.article-body`，不要把正文样式泄漏到全局。

- h1/h2 底部分隔线；blockquote 左 3px `--accent` + `--accent-bg` + 右圆角 8。
- 行内 code：4px 圆角、`--code-bg`。
- 代码块：`#242424`、圆角 10、highlight.js Catppuccin Mocha。复制钮绝对定位，默认半透明。
- 任务列表勾选后删除线 + `--date-color`。
- 中性底用 `rgba(128,128,128,.08/.14)`，避免跟主题偏色。

## Profile（另一套）

全视口减 54px，左栏约 378、白字、圆形头像 170。内容区卡片：

- 圆角 **40px**，白底，`border: 2px solid rgba(255,255,255,0.18)`。
- 方卡 220²；宽卡 440；专栏卡 506。
- 节标题 32/700、浅字、轻阴影，不是主站 32px 黑题。

不要把 40px 圆角或白字体系用回列表 / 详情。

## 动效与加载

| 场景 | 值 |
|------|----|
| 链接色 | 0.15–0.2s ease |
| Hero / 负 margin | 0.4s `cubic-bezier(0.4, 0, 0.2, 1)` |
| 路由 `.fade` | 0.25s，进场 `translateY(10px)` |
| Tooltip | 0.18s opacity + 上移 4px |
| 封面交叉淡入 | 0.5s（NowPlaying） |
| Skeleton | `.sk` 1.5s 横向 shimmer，圆角 6 |

`Loading` variant：`list` | `detail` | `archive`。新页面补同形状骨架，不要转圈。

## 实现约定

- SolidJS + 同目录 SCSS。颜色用 token；站点文案 / 侧栏开关 / Hero 走 `useSiteConfig()`。
- 日期用 `fmtDate`；评论时刻用 `fmtCommentTime`。图标 `lucide-solid`；水合敏感的自定义 SVG 用 `lib/lucide-icon.tsx`。
- 读 resource 只放局部 `<Suspense>`。客户端滚动条初始化在 `index.tsx`，不要塞进组件树。
- 函数不自解释时补 JSDoc（作用、参数、返回值；不写过程）。
