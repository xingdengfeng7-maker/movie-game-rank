# AGENTS.md — 双工具协作契约（Antigravity × Codex）

本文件是 `movie-game-rank`（从夯到拉：电影与游戏双模式主观排行与年度总结开源工具）的唯一工程契约。无论是 **Antigravity** 还是 **Codex** 接手本项目，开工前都必须先完整阅读本文件并严格遵守以下约定。

---

## 1. 项目目标

打造一个**美观、顺滑、可多年复用且支持开源分享**的“从夯到拉” Tier List 排行工作台：

- **双模式 + 自定义**：内置**电影模式**（默认 `2:3` 竖版海报）、**游戏模式**（默认 `2:3` 竖版封面，紧凑不切字，可切 `16:9` 横图 / `3:4` 竖图）与**自定义模式**（默认 `1:1` 方图）。
- **年度总结多榜单架构**：支持新建、切换、归档多个榜单（按年份 + 模式管理），每年都能复用同一套工具沉淀个人档案。
- **模板包分享**：区分 `full-board`（含排名的完整备份）与 `template-pack`（仅含待排作品池与档位配置的模板包），方便开源分享给他人直接拖动排名。
- **高清净版导图**：使用 `html-to-image` 导出 2x 高清 PNG，导出时自动隐藏编辑控件、空行占位提示与待排池。

---

## 2. 四阶段接力分工（Antigravity × Codex）

每次工具交接必须先通过 `npm run typecheck && npm run lint && npm run build` 并完成一次干净的 `git commit`。

| 阶段 | 主力工具 | 交付范围 | 状态 |
| --- | --- | --- | --- |
| Stage 1 | Antigravity | 项目骨架、核心类型契约、预设工厂、`AGENTS.md`、MIT 许可与 GitHub 建仓推送 | 已完成 |
| Stage 2 | Antigravity | 完整 UI 视觉定调（暗色画廊/浅色极简）、双模式切换、`@dnd-kit` 拖拽排序、档位自定义、多年度榜单栏、本地批量传图与 `Ctrl+V` 粘贴、IndexedDB 持久化与 JSON 导入导出、2x 高清 PNG 导出、实机浏览器视觉验收 | 已完成 |
| Stage 3 | Codex | 服务端 API（`/api/search/game` Steam 免 Key、`/api/search/movie` TMDB 可选降级、`/api/image-proxy` 严格白名单防 SSRF）、Zod JSON 校验、客户端裁图（`react-easy-crop`）、撤销/重做、Playwright E2E 测试 | 已完成 |
| Stage 4 | Antigravity | 统一搜索/裁剪/归档弹窗视觉质感、最终浏览器体验验收、Vercel 一键部署入口与 `README.md` 实拍截图 | 已完成 |

---

## 3. 技术栈与目录规范

- **框架**：Next.js 15（App Router）+ React 19 + TypeScript（`strict: true`）
- **样式**：Tailwind CSS v3 + CSS Variables（`class` 模式切换深浅色）+ `lucide-react`
- **拖拽**：`@dnd-kit/core` + `@dnd-kit/sortable` + `@dnd-kit/utilities`
- **导图与裁剪**：`html-to-image`、`react-easy-crop`
- **存储与校验**：`idb-keyval`（IndexedDB）、`zod`

```text
docs/
└── screenshots/
    ├── studio-dark.png     # 暗色画廊工作台实拍截图
    └── export-2x-dark.png  # 2x 高清净版 PNG 导出效果图
src/
├── app/
│   ├── layout.tsx          # 全局布局与暗色画廊风根样式
│   ├── globals.css         # CSS 变量、深浅色主题色板与滚动条
│   ├── page.tsx            # 主工作台入口（渲染 RankStudio）
│   └── api/
│       ├── image-proxy/route.ts   # 同源 HTTPS 白名单图片代理
│       ├── search/game/route.ts   # Bangumi + Steam 免 Key 中文双引擎搜游戏
│       └── search/movie/route.ts  # TMDB 中文搜电影（无 Key 优雅降级）
├── components/
│   ├── RankStudio.tsx      # 核心客户端工作台（@dnd-kit 多容器拖拽、剪贴板粘贴、IndexedDB 同步、Toast）
│   ├── TopToolbar.tsx      # 单行紧凑顶栏（榜单切换、比例分段器、片名开关、JSON 菜单、深浅主题、导出高清图）
│   ├── TierRowCard.tsx     # 档位行与自定义弹层（纯白居中、5 种艺术字、改名、10 色色板、上下移动、删除退回待排）
│   ├── WorkCard.tsx        # 可排序作品卡片（4 种比例、悬停操作、DragOverlay 预览体）
│   ├── UnrankedPool.tsx    # 待排作品池（在线搜索、系统文件拖入、批量传图、手动建卡、载入示例、清空）
│   ├── BoardManagerModal.tsx # 多年度榜单管理弹窗（新建/切换/复制/删除）
│   ├── ItemEditModal.tsx   # 作品详情编辑、裁剪入口与快捷移动弹窗
│   ├── SearchModal.tsx     # Steam / TMDB 在线搜索与封面选择弹窗（外层独立滚动防行距压缩）
│   ├── CoverCropper.tsx    # 基于 react-easy-crop 的按比例封面裁剪弹窗
│   └── useBoardHistory.ts  # 按榜单隔离的 Undo/Redo 历史栈（每榜最多 30 步）
├── lib/
│   ├── presets.ts          # 默认“从夯到拉”五档、5 种艺术字、10 色色板、模式预设、createBoard 与 buildTemplatePackage
│   ├── demo-data.ts        # 纯本地 Base64 SVG 海报/头图生成器与电影/游戏初始示例
│   ├── image.ts            # 上传/粘贴图片 Canvas 压缩（WebP/JPEG）、裁图输出与标题提取
│   ├── cover-url.ts        # 封面域名白名单校验与同源代理地址构造
│   ├── storage.ts          # idb-keyval IndexedDB 持久化、主题存取与 Zod JSON 导入校验
│   ├── export-image.ts     # html-to-image 2x 净版 PNG 导出（自动跳过 data-export-ignore="true"）
│   ├── utils.ts            # cn()、createId()、getContrastTextColor() 与 UTF-8 安全 svgToBase64DataUrl()
│   └── server/
│       ├── image-proxy.ts  # TLS lookup 公网 IP 校验、防重定向、大小与 MIME 限制
│       └── search.ts       # 搜索参数校验与上游请求封装
└── types/
    ├── rank.ts             # 榜单、作品、档位、模板包核心 TypeScript Schema
    └── search.ts           # 搜索响应与结果类型定义
tests/
├── api.spec.ts             # 图片代理 SSRF 防护与搜索接口测试
└── studio.spec.ts          # Playwright 端到端交互、裁图、导图与备份回读测试
```

---

## 4. 不可违背的工程红线

1. **禁止原生 HTML5 拖拽**：所有卡片拖拽（待排池 → 档位、跨档位移动、同档位左右排序、拖回待排池）必须使用 `@dnd-kit/core` 与 `@dnd-kit/sortable`。
2. **持久化必须使用 IndexedDB**：禁止把大体积图片 DataURL 或多年度榜单数据塞入 `localStorage`（受约 5MB 配额限制）；后续接入 `idb-keyval` 并在本地上传时做适度压缩（WebP/JPEG）。
3. **图片代理必须防 SSRF**：实现 `/api/image-proxy` 时，必须只允许 `https:` 协议并校验严格域名白名单：
   - `image.tmdb.org`
   - `shared.fastly.steamstatic.com`
   - `shared.akamai.steamstatic.com`
   - `cdn.akamai.steamstatic.com`
   - `store.akamai.steamstatic.com`
   - `media.rawg.io`
   - `lain.bgm.tv`
   同时拦截内网/回环 IP（`127.0.0.0/8`、`10.0.0.0/8`、`172.16.0.0/12`、`192.168.0.0/16`、`::1` 等）、限制重定向与响应体大小及 `Content-Type: image/*`。
4. **导出净版保障**：`html-to-image` 导出区域只包含标题区与已排档位主体，自动排除编辑图标、增删档位按钮、空行占位文案与底部待排池；所有外链封面必须经同源代理或 DataURL 载入，防止 Canvas CORS 污染导致导出空白。
5. **密钥零泄露**：禁止在源码、`README.md` 或客户端组件中硬编码真实 API Key；`.env.local` 必须保持在 `.gitignore` 中，仓库只维护 `.env.example`。未配置 `TMDB_API_KEY` 时必须优雅降级并给出中文提示。
6. **Schema 向前兼容**：修改 `src/types/rank.ts` 中 `RankBoard` / `TemplatePackage` 字段时必须维护 `schemaVersion` 并编写迁移逻辑，确保用户往年导出的 JSON 备份永不失效。
7. **禁止使用原生 `<img>` 以外的复杂外部依赖阻断导出**：导出区卡片使用普通 `<img>` 搭配 `crossOrigin="anonymous"` 或同源路径，配合 `next.config.mjs` 的 `images: { unoptimized: true }`。

---

## 5. 默认视觉令牌（Design Tokens）

- **默认五档（从高到低）**：
  1. `夯`：`#EF4444`（鲜红）
  2. `顶级`：`#F97316`（暖橙）
  3. `人上人`：`#EAB308`（明黄）
  4. `NPC`：`#22C55E`（草绿）
  5. `拉完了`：`#64748B`（冷灰）
- **暗色画廊风（默认）**：背景 `#0F1115`，卡片面板 `#181B22`，抬升面 `#20242E`，低对比边框 `#2A2F3A`，主文字 `#F3F4F6`，次文字 `#9CA3AF`。
- **浅色极简风**：背景 `#F6F7F9`，卡片面板 `#FFFFFF`，低对比边框 `#E5E7EB`，主文字 `#111827`，次文字 `#6B7280`。
- **克制原则**：避免刺眼纯黑、廉价霓虹发光特效和过多装饰渐变；以对齐、留白、统一封面比例（`object-cover`）建立高级感。
- **档位文字与艺术字规范**：左侧 5 档（含明黄 `人上人`）及快捷移动按钮文字统一使用纯白色 `#FFFFFF`，水平与垂直严格居中（悬停「调整」提示须绝对定位脱离文档流）；提供 5 种纯 CSS 可切换艺术字（兼容 `html-to-image` 2x PNG 导图），默认 **`esports-italic`（电竞斜切体）**，其余可选：`cinema-bold`（影院海报黑）、`variety-stroke`（综艺描边体）、`editorial-serif`（烫金印章体）、`emboss-glow`（浮雕光晕体）。Stage 3 开发须完整保留此视觉规范。

---

## 6. 提交与校验规范

提交前在仓库根目录运行并确保全部退出码为 0：

```bash
npm run typecheck
npm run lint
npm run build
```

Commit 消息遵循 Conventional Commits（如 `feat:`、`fix:`、`refactor:`、`test:`、`docs:`、`chore:`）。
