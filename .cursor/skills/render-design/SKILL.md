---
name: render-design
description: >-
  Apply the ktblog render (SolidJS 前台) visual language when adding or restyling
  pages, cards, sidebar, hero, typography, comments, or SCSS. Use when working in
  render/src, or when the user mentions 前台、样式、设计、UI、卡片、hero、侧边栏、评论.
  Console uses dividers, not this system.
---

# Render 设计

前台是**图文杂志式个人博客**：浅灰底、白色大圆角卡片压在全幅 Hero 照片上。层级靠字重、字距和颜色，不靠描边。安静、偏编辑排版，不是 SaaS / 仪表盘。

改 UI 前先对照现有页面（`PostCard`、侧栏卡片、`PostDetail`、`Archive`、`FriendLinks`、`CommentSection`），再动手。`console` 用分割线，与本 skill 无关。

组件级细节与配方见 [reference.md](reference.md)。

## 工作流

1. 判断页面气质：主站内容页，还是 `/profile` 名片墙。
2. 复用 token 与现有布局类，不要新开一套颜色或栅格。
3. 样式与组件同目录：`Foo.tsx` + `Foo.scss`。
4. 读取 resource（如 `post()`）必须包在**局部** `<Suspense>` 内，fallback 用同形状的 `Loading` skeleton。
5. 可配置文案、链接、侧栏开关走 `useSiteConfig()` / `renderUi`，不要写死。

## 两套气质

| 场景 | 用法 |
|------|------|
| 主站（列表、详情、归档、友链、筛选） | 白卡片 + `--bg` 浅灰底 + 蓝强调；hover 软阴影 |
| `/profile` | 全屏照片、白字、40px 圆角白卡片；不要把这套圆角/白字带回主站 |

## Token

颜色、字体、阴影只从 `render/src/index.scss` 的 `:root` 取。组件里不要另起灰色或蓝色。

```
--bg #f0f0f0          --card-bg #fff         --border #e5e4e7
--title-color #191C1E --summary-color #444651 --date-color #757682
--text #6b6375        --text-h #08060d
--accent #3a6bff      --accent-bg 8%         --accent-border 45%
--tag-color / --tag-border #0000AF
--code-bg #f4f3ec
--shadow  低对比、仅 hover
--sans / --heading  Arial, Helvetica, Roboto
--mono  ui-monospace, Consolas
```

暗色变量整段注释掉了，不要启用、不要补 dark 皮肤。点赞等情感色用 `#ff6699`，不进 token。

字体角色（Google Fonts 未加载，声明栈仍要写上，回退到 `--sans`）：

| 角色 | 栈 | 用法 |
|------|----|------|
| 标题 / 导航 | `var(--heading)` | 700，色 `--title-color` |
| 正文 / 摘要 | `'Inter', 'Noto Sans SC', var(--sans)` | 16px，1.6–1.85，色 `--summary-color` |
| 日期 / 数字 | `'Work Sans', var(--sans)` | 12–13px，大写 + 宽字距 |
| 筛选页大标题 | `'Noto Serif SC', 'Noto Serif', serif` | 900，白色压在 Hero 上 |
| 代码 | `var(--mono)` | 行内 `--code-bg`；块 `#242424` |

## 布局

- 内容宽 **1200px** 居中。主栏 + 侧栏：`1fr 320px`，`gap: 32px`。
- 断点：**1024px** 单列、侧栏横排；**640px** 再收 padding（`20px` → `12px`）。
- 壳层：`NavBar`（54px 固定）+ `Hero` + 负 margin 上叠的 `.page-content` + `Footer`。变体由 `getLayoutConfig` 决定：`layout-default` / `layout-detail` / `layout-compact` / `layout-profile`。新页面先挂已有变体，不要另写一套 hero 高度。
- 侧栏桌面 `sticky; top: 70px`（54 + 16）。
- 原生滚动条隐藏；自定义 overlay scrollbar 已全局接入，不要给容器加默认条。

## 卡片（主站默认）

白底、**16–17px** 圆角、无描边、padding **16–25px**。默认无阴影；`transition: box-shadow 0.2s`，hover 用 `var(--shadow)`。
，
内嵌图 9–16px 圆角。封面卡（`PostCard`）高 270px、封面 269px。空状态也是同圆角白底，居中图标 + `--summary-color` 文案。

例外：`LinkCard` / `NowPlayingCard` / 友链卡是彩色或封面底，不是白卡片，不要强行加 `--card-bg` 和 hover 阴影。

## 排版层级

- 页内大标题：32px / 700 / `letter-spacing: -0.3px` / `--title-color`。
- 卡片标题：约 29px / 700 / 行高 1.2。
- **元信息**（分类、标签、日期、页脚链接）：12px、700（日期 400）、`uppercase`、`letter-spacing: 0.15em–0.18em`。分类前加 8px 空心圆点。
- 日期格式 `YYYY / MM / DD`（`fmtDate`）。
- 正文链接：`var(--accent)` + 下划线，hover 加深 `text-decoration-color`。

## 交互

- 时长 **0.15–0.2s**；hero / 布局高度用 `cubic-bezier(0.4, 0, 0.2, 1)`。
- 路由：`.fade`（opacity + `translateY(10px)`，0.25s）。
- 链接 / 标题 hover → `--accent`；导航字与图标 hover → `opacity: 0.8`。
- 可点条目（系列卡、勋章）：`translateY(-2px)`，可叠加 `--accent-bg`。
- Tooltip：`rgba(25, 28, 30, 0.92)`、8px 圆角、12px Inter，自下而上 4px 淡入。
- 加载：`.sk` shimmer，形状对齐真实卡片，不要转圈或骨架条。

## 图标

`lucide-solid`，stroke 2、`currentColor`、默认 24。装饰图加 `aria-hidden="true"`。需要自定义节点时用 `render/src/lib/lucide-icon.tsx`（禁止 `Dynamic`，会破坏水合）。

## 禁止

- 默认给卡片加边框、实线分割当主分隔（页脚底栏、文章 hr、表格除外）。
- 新灰、新蓝、新阴影、新圆角体系。
- 把 Profile 的 40px 胶囊卡用到主站，或把主站白卡搬进 Profile。
- 全局 `Suspense` 读 resource（会打断路由 Transition）。
- 给滚动容器显示原生 scrollbar。
