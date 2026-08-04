<picture>
  <source media="(prefers-color-scheme: dark)" srcset="share_assets/logo_dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="share_assets/logo.svg">
  <img alt="KTBlog" src="share_assets/logo.svg" height="40">
</picture>

一套完整的个人博客系统，采用 pnpm monorepo 管理，前后台分离。

| 包 | 职责 | 技术栈 |
|---|------|--------|
| `server` | API 服务 + SSR | Hono, Prisma 7, Node |
| `render` | 前台展示 | SolidJS, Vite |
| `console` | 管理后台 | Vue 3, Vuetify |

MySQL 存储，opaque token 认证。

## 快速开始

> 前置要求：Node 20+、pnpm 10+、MySQL

```bash
pnpm install

# 在 server/.env 中配置数据库连接
# DATABASE_URL="mysql://user:pass@localhost:3306/ktblog"

# 执行数据库迁移
cd server && npx prisma migrate deploy

# 回到根目录，启动开发环境
cd ..
pnpm dev
```

`pnpm dev` 同时启动 server（:3000）与 render 的 Vite dev server。

管理后台需单独启动：

```bash
cd console && pnpm dev
```

## 项目结构

```
├── server/
│   ├── src/
│   │   ├── routes/        # API 路由（auth, posts, stats）
│   │   ├── lib/           # Prisma client、鉴权、站点配置
│   │   ├── app.ts         # Hono 应用入口，挂载 CORS / 静态资源 / SSR
│   │   └── index.ts       # 服务启动，监听 :3000
│   └── prisma/
│       ├── schema.prisma  # 数据模型定义
│       └── migrations/
├── render/
│   └── src/
│       ├── pages/         # PostList, PostDetail, Archive …
│       ├── routes.tsx     # 前台路由
│       └── lib/api.tsx    # Hono RPC 类型化请求
├── console/
│   └── src/
│       ├── pages/         # 文件路由：posts/, setting/, about
│       └── server.ts      # API 基址配置
└── share_assets/          # 共享 logo 资源
```

## 数据模型

User → Post，Post 可关联 Category、Tag（多对多）、Series。
支持树形 Comment 与 Reaction。
SiteConfig 以单行 JSON 存储全站配置。

## API 一览

所有接口均挂载于 `/api` 路径下。

| 方法 | 路径 | 认证 | 说明 |
|------|------|:----:|------|
| POST | `/api/auth/login` | - | 登录，返回 token |
| GET | `/api/posts/` | - | 文章列表，支持分页 / 分类 / 标签筛选 |
| GET | `/api/posts/:slug` | - | 文章详情 |
| GET | `/api/posts/manage` | ✓ | 管理端文章列表 |
| GET | `/api/posts/manage/:id` | ✓ | 管理端文章详情 |
| POST | `/api/posts/` | ✓ | 创建文章 |
| PUT | `/api/posts/:id` | ✓ | 更新文章 |
| DELETE | `/api/posts/:id` | ✓ | 删除文章 |
| GET | `/api/stats/` | ✓ | 仪表盘统计 |

## 构建与部署

```bash
# 构建前台（客户端 + SSR）
cd render && pnpm build

# 构建管理后台
cd console && pnpm build

# 构建服务端
cd server && pnpm build

# 生产启动
cd server && pnpm start
```

## AI大人提供的施工清单
### P0：上线前必须完成
- [ ] 打通 `console` 的生产部署：目前后台产物未由服务端提供访问。
- [ ] 建立环境配置模板：补 `.env.example`，避免凭据与部署参数只存在本地。
- [ ] 认证安全：token 增加过期与注销；登录增加限流；CORS 改为白名单。
- [ ] 修复内容 XSS 风险：文章页直接使用 `innerHTML`，应采用 HTML 消毒或受限 Markdown 渲染。
- [ ] 删除/关闭调试接口 `/random`、`/hello2`。
- [ ] 改掉种子账号默认弱密码，并确认 OSS AccessKey 不会暴露给未授权用户。
- [ ] 写部署文档：数据库迁移、构建顺序、前后台访问路径、备份恢复步骤。

### P1：补齐核心产品能力
- [ ] 评论系统：后端接口、前台展示、后台审核/删除、反垃圾策略。
- [*] 系列文章：已有数据模型，但缺少系列 CRUD、后台选择器和文章内导航。
- [ ] 正式编辑器：从纯文本框升级为 Markdown 编辑/预览，并统一前台渲染规则。
- [ ] SEO：文章级 title、description、canonical、OG 标签；补 `sitemap.xml`、`robots.txt`、RSS。
- [ ] 前台分页与搜索优化：文章列表现在固定加载，归档页一次请求 9999 篇文章。
- [ ] 文章互动：点赞（已有 `Reaction` 模型）或阅读进度等轻量能力。
- [ ] 独立“关于”页：导航目前仍指向首页，可复用已有个人页配置。

### P1：工程质量
- [ ] 增加测试：登录、文章 CRUD、鉴权、图床签名等 API 集成测试；关键前台流程 e2e。
- [ ] 增加 CI：安装、类型检查、测试、构建、Prisma migration 校验。
- [ ] 引入 ESLint + Prettier，并统一提交前检查。
- [ ] 更新 README：现有 API 文档明显落后于实际实现；`console` 和 `render` 的 README 还是模板。
- [ ] 增加 Docker/Compose 或部署示例，降低新环境部署成本。

### P2：体验与长期维护
- [ ] 实现暗色主题；当前 UI 中已有入口但未完成逻辑。
- [ ] 可访问性：补图片 `alt`、键盘可操作性、焦点样式与色彩对比度。
- [ ] 统一图标体系，减少个人页与其他页面的图标风格差异。
- [ ] 多用户/RBAC：数据模型已有用户类型，但权限尚未细分。
- [ ] 站点配置缓存与性能监控：当前 SSR 会频繁读取配置，统计数据重启后会丢失。
- [ ] 自动化备份、错误日志和告警。
- [ ] 统一中英文文案，补 LICENSE。