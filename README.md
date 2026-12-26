# movie-game-rank（从夯到拉）

一个美观、顺滑、可按年份长期沉淀的**电影 + 游戏双模式“从夯到拉”主观排行工具**，支持拖拽排序、自定义档位、模板包分享与高清长图导出。开源免费（MIT）。

> 在线体验：[https://movie-game-rank.vercel.app](https://movie-game-rank.vercel.app) · 四阶段开发与 Playwright 端到端测试已全部完成，支持一键免费部署到 Vercel。

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fxingdengfeng7-maker%2Fmovie-game-rank&env=TMDB_API_KEY&envDescription=Optional%20TMDB%20API%20Key%20for%20online%20movie%20search&envLink=https%3A%2F%2Fwww.themoviedb.org%2Fsettings%2Fapi)

## 界面与导出效果

### 暗色画廊工作台（默认「电竞斜切体」+ 5 种艺术字自由切换）
![movie-game-rank 工作台界面](./docs/screenshots/studio-dark.png)

### 2x 高清净版 PNG 导出效果（自动隐藏工具栏、空行提示与待排池）
![movie-game-rank 2x 高清导出图](./docs/screenshots/export-2x-dark.png)

## 核心特性

- **电影 / 游戏 / 自定义三模式预设**：电影与游戏默认均采用紧凑不切字的 `2:3` 竖版封面，也可一键切换 `16:9` 横图、`3:4` 竖图与 `1:1` 方图，统一 `object-cover` 对齐。
- **经典五档 + 5 种艺术字自由切换**：预设 `夯 / 顶级 / 人上人 / NPC / 拉完了` 经典配色与纯白居中标签，提供 `电竞斜切体（默认） / 影院海报黑 / 综艺描边体 / 烫金印章体 / 浮雕光晕体` 实时切换，支持改名、调色、增删档位与调整顺序。
- **流畅拖拽体验**：基于 `@dnd-kit` 实现待排池 → 档位、跨档位移动与同档位左右排序，告别难用的原生 HTML5 拖拽。
- **年度总结多榜单**：按年份与模式管理多份榜单，使用 `IndexedDB` 本地持久化，存下多年个人影游档案。
- **模板包开源分享**：支持导出完整备份（`full-board`）或仅含待排作品集的模板包（`template-pack`），他人一键导入即可排自己的榜单。
- **封面录入**：
  - 本地批量拖图 + `Ctrl+V` 粘贴截图 + 轻量裁图；
  - Bangumi + Steam 免 Key 双引擎中文搜游戏（支持「星际拓荒」等中文别名自动桥接 Steam 竖版超清封面，并覆盖 Switch / PS5 主机独占作品）；
  - TMDB 可选 API Key 中文搜电影（服务端统一配置，访客免填 Key）；
  - 在线封面经同源代理加载，加入待排池后以 DataURL 保存到 IndexedDB。编辑作品时可以按当前卡片比例裁剪，点击“保存修改”生效。
- **撤销和重做**（Ctrl+Z / Ctrl+Y）按榜单分别保留最近 30 步操作。拖拽松手后记为一步，刷新页面后清空历史。新建、删除榜单等管理操作不计入历史。
- **高清净版导图**：一键导出 2x 高清 PNG，自动隐藏操作按钮、空行提示与待排池。

## 本地开发

环境要求：Node.js 20+（推荐 LTS）。

```bash
npm install
cp .env.example .env.local   # 可选：填写 TMDB_API_KEY
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000) 查看效果。

常用校验命令：

```bash
npm run typecheck
npm run lint
npm run build
npx playwright install chromium   # 使用已安装的 Chrome 时可跳过
npm run test:e2e
```

Playwright 会在本机 3210 端口启动生产构建。默认测试使用固定图片和模拟搜索数据，Windows 上会优先使用标准路径的 Chrome。其他安装位置可设置 `PLAYWRIGHT_CHANNEL=chrome`。设置 `TEST_LIVE_STEAM=1` 可同时验证 Steam 中文搜索和横竖封面。若本地网络依赖系统信任的证书，Node.js 24 可在启动前设置 `NODE_USE_SYSTEM_CA=1`。

## 搜索与封面接口

| GET 请求 | 行为 |
| --- | --- |
| `/api/search/game?q=星际拓荒` | Bangumi + Steam 双引擎免 Key 搜索。自动桥接中文名至 Steam App 并优先提供 `2:3` 竖版高清封面，同时支持主机独占游戏。 |
| `/api/search/movie?q=电影名` | TMDB 中文搜索。无密钥时返回 HTTP 503、`TMDB_NOT_CONFIGURED` 和中文提示，仍可上传或粘贴。 |
| `/api/image-proxy?url=编码后的图片地址` | 仅接受契约中的七个 HTTPS 主机（含 `lain.bgm.tv`），连接时检查公网 IP，不跟随重定向。只接收 JPEG、PNG、WebP、AVIF 和 GIF，最大 4 MiB。 |

搜索词长度为 1～100 个字符。成功响应的 `results` 列表包含 `source`、`externalId`、`title`、`landscape` 和 `portrait`，有资料时附带年份及副标题。

## 环境变量说明（可选）

详见 [`.env.example`](./.env.example)：

| 变量名 | 是否必需 | 说明 |
| --- | --- | --- |
| `TMDB_API_KEY` | 可选 | 免费 TMDB API Key，用于在线搜电影；未配置时优雅降级为本地上传/粘贴 |
| `RAWG_API_KEY` | 可选 | 预留，当前游戏搜索只使用 Steam，无需 Key |
| `NEXT_PUBLIC_SITE_URL` | 可选 | 站点访问地址，本地默认 `http://localhost:3000` |

## 一键部署到 Vercel（免费）

1. 将本仓库推送或 Fork 到你的 GitHub 账号；
2. 登录 [Vercel](https://vercel.com)，点击 **Add New Project** 导入仓库；
3. 按需在 Environment Variables 中填入 `TMDB_API_KEY`（可选）；
4. 点击 **Deploy**，即可获得可公开分享的 HTTPS 网址。

## 协作开发规范

本项目采用 **Antigravity × Codex** 四阶段接力开发，完整架构红线、视觉令牌与阶段划分请先阅读 [`AGENTS.md`](./AGENTS.md)。

## 开源许可

[MIT License](./LICENSE) © 2026 九龙浦 (`xingdengfeng7-maker`)
