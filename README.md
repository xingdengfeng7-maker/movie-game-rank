# movie-game-rank（从夯到拉）

一个美观、顺滑、可按年份长期沉淀的**电影 + 游戏双模式“从夯到拉”主观排行工具**，支持拖拽排序、自定义档位、模板包分享与高清长图导出。开源免费（MIT）。

> **当前进度**：Stage 1 基础骨架与双工具协作契约（`AGENTS.md`）已就绪；下一步（Stage 2）将完成完整交互工作台与视觉验收。

## 规划核心特性

- **电影 / 游戏 / 自定义三模式预设**：一键切换 `2:3` 竖版电影海报、`16:9` 横版游戏头图、`3:4` 竖版封面与 `1:1` 方图，所有封面统一 `object-cover` 对齐。
- **经典五档 + 自由自定义**：预设 `夯 / 顶级 / 人上人 / NPC / 拉完了` 经典配色，支持改名、调色、增删档位与调整顺序。
- **流畅拖拽体验**：基于 `@dnd-kit` 实现待排池 → 档位、跨档位移动与同档位左右排序，告别难用的原生 HTML5 拖拽。
- **年度总结多榜单**：按年份与模式管理多份榜单，使用 `IndexedDB` 本地持久化，存下多年个人影游档案。
- **模板包开源分享**：支持导出完整备份（`full-board`）或仅含待排作品集的模板包（`template-pack`），他人一键导入即可排自己的榜单。
- **极速录图（路线图）**：
  - 本地批量拖图 + `Ctrl+V` 粘贴截图 + 轻量裁图；
  - Steam 免 Key 中文搜游戏；
  - TMDB 可选 API Key 中文搜电影（服务端统一配置，访客免填 Key）；
  - 同源图片代理，彻底规避 `html-to-image` 导出时的 CORS 空白问题。
- **高清净版导图**：一键导出 2x 高清 PNG，自动隐藏操作按钮、空行提示与待排池。

## 本地开发

环境要求：Node.js 18+（推荐 LTS）。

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
```

## 环境变量说明（可选）

详见 [`.env.example`](./.env.example)：

| 变量名 | 是否必需 | 说明 |
| --- | --- | --- |
| `TMDB_API_KEY` | 可选 | 免费 TMDB API Key，用于在线搜电影；未配置时优雅降级为本地上传/粘贴 |
| `RAWG_API_KEY` | 可选 | 用于补充非 Steam 主机独占游戏搜索；Steam 搜索无需 Key |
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
