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

## 2. 阶段接力分工（Antigravity × Codex）

每次工具交接必须先通过 `npm run typecheck && npm run lint && npm run build` 并完成一次干净的 `git commit`。

| 阶段 | 主力工具 | 交付范围 | 状态 |
| --- | --- | --- | --- |
| Stage 1 | Antigravity | 项目骨架、核心类型契约、预设工厂、`AGENTS.md`、MIT 许可与 GitHub 建仓推送 | 已完成 |
| Stage 2 | Antigravity | 完整 UI 视觉定调（暗色画廊/浅色极简）、双模式切换、`@dnd-kit` 拖拽排序、档位自定义、多年度榜单栏、本地批量传图与 `Ctrl+V` 粘贴、IndexedDB 持久化与 JSON 导入导出、2x 高清 PNG 导出、实机浏览器视觉验收 | 已完成 |
| Stage 3 | Codex | 服务端 API（`/api/search/game` Steam 免 Key、`/api/search/movie` TMDB 可选降级、`/api/image-proxy` 严格白名单防 SSRF）、Zod JSON 校验、客户端裁图（`react-easy-crop`）、撤销/重做、Playwright E2E 测试 | 已完成 |
| Stage 4 | Antigravity | 统一搜索/裁剪/归档弹窗视觉质感、最终浏览器体验验收、Vercel 一键部署入口与 `README.md` 实拍截图 | 已完成 |
| Stage 5 | Antigravity | 稳定性与功能缺陷修复：Portal 视口感知档位编辑器与浮动菜单/移动抽屉、IndexedDB 真实保存状态反馈与防覆写保护、动态年份与历史年份支持、清空与删除安全区分、模板包隐私与打乱选项 | 已完成 |
| Stage 6 | Antigravity | 桌面端单行紧凑顶栏与统一外观面板、可固定/收起底部待排池、移动端独立布局与触摸适配、离屏 1200px 宽版 2x PNG 导出、10 视口实测与 10/30/60/100 项规模回归测试 | 已完成 |
| Stage 6.5 | Codex | 存档事务迁移、按榜单版本检测跨页冲突、触摸拖拽与误删保护、底栏动态留白、重复添加确认和回归测试 | 已完成 |
| Stage 7 | Antigravity | 独立高清导出预览与三档分享布局、CSS RGB 透明度令牌修复与紧凑不透明待排池、10 种几何插画 23 项原创示例海报、轻量 Tooltip 与移动端编辑弹窗精修、33 项测试与 12 视口/100 WebP 压测 | 已完成 |
| Stage 7.5 | Codex | 预览焦点与粘贴隔离、快捷导出校验与备注保护、横屏设置区、跨端字号与缩放、超限提示、大榜单分段绘制与 PNG 像素回归 | 已完成 |
| Stage 8 | Antigravity | 桌面 Chrome/Edge 回归、17 视口/断点/缩放复拍、导出像素对照、100 张独立 WebP 压测、干净 `npm ci` 验证、实网接口抽验、README/部署按钮/环境变量校对、最小只读 CI 与发布说明准备 | 本地候选通过，真机待补验 |
| Stage 8.5 | Codex | 独立复查弹窗隔离、横屏、实网降级、高清导出与发布条件 | 已完成 |
| Stage 8.6 | Codex | 弹窗焦点与粘贴隔离、低高度布局、搜索回退、大榜导出、依赖更新与 Node 24 CI | 本地修复，真机待补验 |
| Stage 9 | Antigravity | 跨视口、百图导出及发布准备 | 桌面与模拟验收，真机待补验 |
| Stage 9.5 | Codex | 独立复查 WebKit 位图缺失、缓存、键盘与首次导出性能 | 已完成 |
| Stage 9.6 | Codex | 位图分批合成与校验、键盘与拖放、焦点恢复、窄屏保存反馈和多引擎回归 | 本地修复，真机待补验 |
| Stage 10 | Antigravity | 多引擎（Chrome/Edge/WebKit/Firefox）回归、Stage 9.6 导出压测、GitHub Actions CI（Draft PR）验证、开源发布文档（CHANGELOG/SECURITY/Release Notes/真机清单）整理 | 桌面与引擎通过，CI 验证中，真机待补验 |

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
    ├── studio-dark.png     # 桌面暗色画廊工作台实拍截图
    ├── studio-light.png    # 桌面浅色极简工作台实拍截图
    ├── mobile-studio.png   # 移动端 390×844 主界面实拍截图
    ├── export-preview.png  # 独立导出预览与排版弹窗截图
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
│   ├── RankStudio.tsx      # 核心客户端工作台（@dnd-kit 多容器拖拽、剪贴板粘贴、IndexedDB 状态与防抖刷新、移动端底栏、Toast）
│   ├── TopToolbar.tsx      # 单行紧凑顶栏（榜单切换、添加作品、比例切换、外观入口、全部退回待排池、撤销重做、保存状态、备份菜单、导出）
│   ├── ModalOverlay.tsx    # 模态层工作台隔离、焦点循环与恢复
│   ├── FloatingMenu.tsx    # Portal 视口感知浮动菜单 / 移动端底部安全区抽屉
│   ├── AppearancePanel.tsx # 统一外观设置面板（5 种艺术字微缩预览、片名开关、比例、卡片密度、深浅主题）
│   ├── TierEditorPopover.tsx # Portal 视口感知档位编辑器（桌面自动翻转防裁切，移动底部抽屉）
│   ├── TierRowCard.tsx     # 档位行与纯白居中艺术字组件（支持紧凑/标准/宽松密度与柔和空位提示）
│   ├── WorkCard.tsx        # 可排序作品卡片（4 种比例 × 3 档密度、触摸滚动协同、点击编辑）
│   ├── UnrankedPool.tsx    # 可固定/收起桌面底栏 & 移动端抽屉待排池（在线搜索、批量传图、手动建卡、删除确认）
│   ├── BoardManagerModal.tsx # 多年度榜单管理弹窗（动态年份+自定义年份、按年分组、两步删除确认）
│   ├── TemplateExportModal.tsx # 分享模板包隐私与打乱导出选项弹窗
│   ├── ExportBoard.tsx     # 独立于视口宽度的净版分享榜单渲染器（预览与下载共用）
│   ├── ExportPreviewModal.tsx # 高清导出预览与排版/倍率/内容开关弹窗
│   ├── Tooltip.tsx         # 轻量 Portal 悬停提示组件（桌面端启用，不进导出图）
│   ├── ItemEditModal.tsx   # 作品详情编辑、裁剪入口与快捷移动弹窗
│   ├── SearchModal.tsx     # Steam + Bangumi / TMDB 在线搜索（支持连续添加、重复标记、竖/横版预览切换）
│   ├── CoverCropper.tsx    # 基于 react-easy-crop 的按比例封面裁剪弹窗（支持重置裁剪）
│   ├── useStudioPersistence.ts # 保存队列、跨页同步、读写异常与冲突副本
│   └── useBoardHistory.ts  # 按榜单隔离的 Undo/Redo 历史栈（每榜最多 30 步）
├── lib/
│   ├── presets.ts          # 默认“从夯到拉”五档、5 种艺术字、10 色色板、模式预设、createBoard 与 buildTemplatePackage
│   ├── demo-data.ts        # 纯本地 Base64 SVG 海报/头图生成器与电影/游戏初始示例
│   ├── image.ts            # 上传/粘贴图片 Canvas 压缩（WebP/JPEG）、裁图输出与标题提取
│   ├── cover-url.ts        # 封面域名白名单校验与同源代理地址构造
│   ├── storage.ts          # idb-keyval IndexedDB 持久化、主题存取与 Zod JSON 导入校验
│   ├── export-layout.ts    # 自动适配/标准宽版/紧凑分享布局计算与安全倍率限制
│   ├── export-prefs.ts     # 独立轻量导出偏好 localStorage 存取（不改动榜单数据）
│   ├── export-image.ts     # html-to-image 排版、位图分批合成、逐卡抽样与 PNG 校验
│   ├── utils.ts            # cn()、createId()、getContrastTextColor() 与 UTF-8 安全 svgToBase64DataUrl()
│   └── server/
│       ├── image-proxy.ts  # TLS lookup 公网 IP 校验、防重定向、大小与 MIME 限制
│       └── search.ts       # 搜索参数校验与上游请求封装
└── types/
    ├── rank.ts             # 榜单、作品、档位、模板包核心 TypeScript Schema
    ├── export.ts           # 导出布局、清晰度、内容开关与结果类型定义
    └── search.ts           # 搜索响应与结果类型定义
tests/
├── api.spec.ts             # 图片代理 SSRF 防护与双引擎搜索接口测试
├── studio.spec.ts          # Playwright 端到端交互、响应式、保存状态、模板隐私与导图回归测试
├── modal.spec.ts           # 弹窗键盘与粘贴隔离、横屏触摸、模板分享
├── persistence.spec.ts     # 存档迁移回滚、读取失败与并发修改保护
├── interaction.spec.ts     # 触摸手势、动态底栏与搜索去重
├── export.spec.ts          # 导出预览、三档布局、倍率尺寸、移动端一致性、坏图报错与紧凑底栏测试
├── bitmap.spec.ts          # WebP、JPEG、PNG 下载像素、漏画与错误编码恢复
└── scale.spec.ts           # 大规模榜单（10 / 30 / 60 / 100 项）稳定与安全导出测试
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
