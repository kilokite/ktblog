# 架构评审

对照当前仓库：pnpm monorepo，`server` / `render` / `console` 三分。评的是分层、契约、部署闭环和安全基线，不是逐页 UI。

分数相对「能安心自托管的个人博客」，不是大厂标准。依据评审时的源码与 README。

---

## 1. 总评

综合成熟度 **6.5 / 10**。

个人博客规模下结构清楚，主链路选得对：Hono RPC 端到端类型、Prisma 模型完整、前台 SSR 用水合 + 进程内回环请求。短板集中在三处——双前端栈、胖路由、以及后台部署 / 会话安全还没收口。功能在长，工程边界没同步长。

| 指标 | 数值 |
|------|------|
| 业务源码（三包 `src`） | 约 9.1k 行 |
| `server/src` | 32 文件 / 约 2.0k 行 |
| `render/src` | 33 文件 / 约 2.3k 行 |
| `console/src` | 32 文件 / 约 4.8k 行 |
| API 路由模块 | 12 |
| 架构问题 | 11 |

不必立刻统一前端框架。Solid + Vue 是真实成本，但现在卡上线的是部署、会话和内容安全，不是组件库。等后台稳定挂在同一域名下、核心 API 有测试后，再评估 `console` 是否值得迁到 Solid。

---

## 2. 运行时怎么走

浏览器请求打到 Hono `:3000`。`/api` 进路由；其余路径走 Solid SSR：用同一 Hono 实例的 `app.request` 在进程内回打自己的 API，再把 HTML 塞进 `render/dist/index.html` 水合。

```
浏览器
  ├─ render（SolidJS 水合，Hono RPC，局部 Suspense）
  └─ console（Vue 3 + Vuetify，文件路由；开发时单独起）
        │
        ▼
     server（Hono）
        CORS * → 静态资源 → /api → SSR fallback
        启动时 seed 默认管理员；Markdown 进程内缓存
        │
        ├─ 类型：hc<ApiType>；SiteConfig / 友链卡片经 @server/* 导入
        └─ 数据：Prisma 7 + MySQL / MariaDB
              User → Post + 分类 / 标签 / 系列
              树形评论、点赞、友链、图床、站点 JSON
```

---

## 3. 分层打分

| 层 | 分数 | 判断 |
|----|------|------|
| 数据模型 | 8 | 实体完整，索引合理；`UserType` / `Reaction` 已建但权限没用上 |
| API 与校验 | 7.5 | Hono + Zod + 公开/管理字段分离做得干净；handler 过厚 |
| 前台 render | 7.5 | SSR 回环、局部 Suspense、站点配置注入都对；归档一次拉 9999 篇 |
| 后台 console | 6 | 功能面全，包名/工具遗留明显，生产未接入 server |
| 类型契约 | 7 | RPC 是亮点；缺独立共享包，前端绑死后端目录 |
| 认证授权 | 4 | opaque token 方向对；无过期 / 注销 / RBAC / 限流 |
| 部署与质量 | 3.5 | 无测试、无 CI、无 `.env.example`；console 构建落点错误 |

---

## 4. 做得对的地方

### 边界大体正确

三个包职责清楚：`server` 管 API 和 SSR，`render` 只管前台展示，`console` 只管管理。公开列表用精简 select，管理端才带完整作者信息，这是有意识的数据边界。

认证按项目约定走 token 表而不是 JWT，token 只存 hash。图床用 OSS 预签名直传，服务端不中转文件。

### 前台运行时质量不错

SSR 不另开 HTTP，用同一 Hono 实例的 `app.request` 回环，避免本地写死端口。文章 Markdown 在服务端渲染并按内容 hash 缓存。`AGENTS.md` 里对局部 Suspense 的约束说明作者吃过水合 / 过渡的亏，并写进了规范。

`SiteConfig` 用 Zod 做默认值与形态约束，前后台共用同一份 schema，比各写各的 JSON 强得多。

---

## 5. 问题清单

### 结构

| 问题 | 说明 |
|------|------|
| 双前端栈成本偏高 | 前台 SolidJS、后台 Vue 3 + Vuetify。个人博客规模下两套组件、路由、构建与心智模型会持续拖慢改动。 |
| 路由层过厚，没有领域层 | 校验、鉴权、Prisma 查询、Markdown 渲染、业务规则全写在 Hono handler 里。`posts.ts` / `comments.ts` 已开始膨胀，后续难测、难复用。 |
| 类型共享靠路径别名 | `render` / `console` 通过 `@server/*` 直连 `server/src`。Hono RPC 本身很好，但前端编译依赖后端源码布局，缺独立契约包。 |
| 包名与遗留代码不一致 | 根包叫 `ktblog-solid`，后台是 `@zkit/client`，还留着 `easyKit` / `$uigo`。说明 console 从另一套脚手架迁过来，边界还没洗干净。 |

### 安全

| 问题 | 说明 |
|------|------|
| `UserType` 只建模、不鉴权 | schema 有 `ADMIN` / `AUTHOR` / `READER`，中间件只校验 token 是否存在。任意登录用户都能改文章、图床、站点配置。 |
| Token 无过期、无注销、无限流 | opaque token 存在 `localStorage`；CORS 全开；登录不限流。设计方向对，但会话生命周期不完整。 |
| Markdown 允许原始 HTML 再 `innerHTML` 注入 | `rehype-raw` + `allowDangerousHtml`，文章页直接 `innerHTML`。后台账号失陷或内容被改即可 XSS。 |
| 图床配置接口回传 AccessKey | `GET /api/images/config` 把完整 OSS 凭据返回给已登录客户端。应只回传脱敏字段，密钥留在服务端。 |

### 运维

| 问题 | 说明 |
|------|------|
| 后台产物不在生产服务路径上 | `console` 构建到仓库根 `dist/public`，server 只托管 `render/dist`。上线后管理后台没有官方入口。 |
| 没有测试、CI、统一 lint | 约 9k 行业务代码、0 个测试文件、无 GitHub Actions、无 ESLint / Prettier。重构和上线都缺安全网。 |
| 站点配置与统计都绑在进程内存 | SSR 每次读库取 site config；stats 存在进程内，重启归零。Markdown 缓存做得对，配置层还没跟上。 |

---

## 6. 代码体量说明了什么

后台行数接近另外两包之和。页面多、表单重是一部分原因，另一部分是 Vuetify 页面把展示和请求写在一起，复用停在组件级（选择器、编辑器），没有 API / 用例层。

`server` 仍然偏薄，适合现在；再加评论反垃圾、系列编排、多用户后，handler 会先撑不住。

---

## 7. 建议改的顺序

### 先做：上线闭环

- 让 server 托管 console 构建产物，补 `.env.example` 和部署顺序。
- 关掉 `/random`、`/hello2`；种子密码不要进生产；CORS 改白名单。
- Token 加过期与注销；登录限流；图床配置脱敏。

### 接着：收紧契约

- Markdown 去掉 raw HTML，或做消毒后再 `innerHTML`。
- 按 `UserType` 做管理接口鉴权，至少区分 ADMIN 与只读。
- 把 `ApiType` / `SiteConfig` 抽到独立共享包，去掉 `@server/*` 穿透。

### 可缓：结构演进

- 文章 / 评论 / 图床从路由里拆出 service，方便测和复用。
- 站点配置加缓存；统计落到库或外部，而不是进程内存。
- 补 CI（typecheck + 构建 + 关键 API 测试）。双前端栈先别急着统一。
