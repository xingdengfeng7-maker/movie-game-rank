# movie-game-rank（从夯到拉）

一个美观、顺滑、可按年份长期沉淀的**电影 + 游戏双模式“从夯到拉”主观排行工具**，支持拖拽排序、自定义档位、模板包分享与高清长图导出。开源免费（MIT）。

> [在线体验](https://movie-game-rank.vercel.app) · [**v1.0.0 正式版**](https://github.com/xingdengfeng7-maker/movie-game-rank/releases/tag/v1.0.0)
>
> 本版以桌面端为核心，已通过 Chrome、Edge 和 Playwright Firefox、WebKit 回归。实体 iPhone Safari 与低性能 Android Chrome 尚未实测。

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fxingdengfeng7-maker%2Fmovie-game-rank)

## 界面与导出效果

### 桌面端暗色画廊工作台（单行顶栏 + 紧凑固定待排池 + 23 项原创示例）
![movie-game-rank 桌面暗色工作台](./docs/screenshots/studio-dark.png)

### 桌面端浅色极简工作台（纯白不透明底栏）
![movie-game-rank 桌面浅色工作台](./docs/screenshots/studio-light.png)

### 独立高清导出预览与排版弹窗（自动适配 / 标准宽版 / 紧凑分享 + 1x–3x）
![movie-game-rank 导出预览弹窗](./docs/screenshots/export-preview.png)

### 移动端独立响应式布局（390×844 单屏清晰呈现 + 底部快捷栏）
![movie-game-rank 移动端界面](./docs/screenshots/mobile-studio.png)

### 2x 高清净版 PNG 导出效果
![movie-game-rank 2x 高清导出图](./docs/screenshots/export-2x-dark.png)

## 核心特性

- **电影 / 游戏 / 自定义三模式预设**：电影与游戏默认均采用紧凑不切字的 `2:3` 竖版封面，支持 `16:9` 横图、`3:4` 竖图与 `1:1` 方图及三档卡片密度（紧凑 / 标准 / 宽松）。
- **经典五档 + 5 种纯 CSS 艺术字**：预设 `夯 / 顶级 / 人上人 / NPC / 拉完了` 与纯白居中标签，外观面板内提供 `电竞斜切体（默认） / 影院海报黑 / 综艺描边体 / 烫金印章体 / 浮雕光晕体` 实时微缩预览切换；档位编辑面板通过 Portal 视口感知定位，任意档位均完整可见。
- **固定/可折叠待排作品池**：桌面端首屏即可看到「待排作品」与「添加作品」，支持固定/取消固定、收起/展开与横向滚动；移动端提供底部快捷操作栏与抽屉式待排池。
- **流畅拖拽体验**：基于 `@dnd-kit` 实现跨容器拖拽与行内左右排序，移动端支持正常上下滑动与长按拖拽、点击快速编辑。
- **年度总结多榜单与可靠本地保存**：自动读取当前系统年份并支持输入任意历史年份；使用 `IndexedDB` 持久化并提供真实保存状态反馈（保存中 / 已保存 / 失败提醒 + 重试与备份入口）。
- **安全备份与隐私分享模板包**：区分 `full-board`（完整保留排名、备注与副标题）和 `template-pack`（导出时默认移除个人备注、打乱顺序并重置副标题，不修改当前榜单）。
- **清晰的操作分层**：「全部退回待排池」（单次点击可撤销）与「删除待排作品 / 删除榜单」（明确数量与二次确认）严格区分。
- **封面录入**：
  - 支持批量选择本地图片、将图片文件直接拖入待排池上传、在工作台（关闭弹窗、离开输入框后）按 `Ctrl+V` 粘贴截图，以及 `react-easy-crop` 轻量裁图（支持重置）；卡片在档位与待排池之间的排序基于 `@dnd-kit` 实现，与文件拖入上传彼此独立；
  - Bangumi + Steam 免 Key 双引擎中文搜游戏（支持「星际拓荒」等中文别名自动桥接 Steam 竖版超清封面，并覆盖 Switch / PS5 主机独占作品，支持连续添加与重复标记）；
  - TMDB 可选 API Key 中文搜电影（服务端统一配置，访客免填 Key）；
  - 在线封面经同源代理加载，加入待排池后以 DataURL 保存到 IndexedDB。
- **撤销和重做**（Ctrl+Z / Ctrl+Y）按榜单分别保留最近 30 步操作。
- **高清净版导图**　默认一键导出 2× PNG。桌面榜单区域宽度达到 1100 px 时沿用工作台宽度，窄屏默认使用 1200 px 标准宽版。待排池、编辑控件和备注正文都不会出现在图片中。
- **预览与排版**　从导出按钮右侧下拉菜单或手机“更多操作”打开。可选自动适配、标准宽版、紧凑分享和 1×、2×、3× 清晰度，独立控制片名、空档位、统计进度、副标题、底部署名、排序说明和备注图标。预览中下载使用所示排版。自定义设置会保留到下次一键导出，点“恢复默认”可恢复默认宽度规则。
- **大榜单**　位图封面分批绘制，逐卡抽样检查是否漏画，再叠加片名和备注图标。检测到异常时会中止下载。画布过大时会降低倍率并显示实际尺寸。如果 1× 仍超限，可隐藏空档位或改用紧凑分享。取消“保留空档位”且没有已排作品时，两个下载入口都会阻止生成空图。
- **键盘与保存**　焦点在卡片上时，用空格或 Enter 开始拖动，Esc 取消。用 Tab 移到卡片内的按钮时，空格或 Enter 只执行按钮操作。窄屏顶栏的转圈表示保存中，绿色勾表示已保存，手机端也可在“更多操作”查看文字状态。
- **紧凑固定待排池与原创示例画廊**：桌面固定态待排池采用独立小尺寸缩略图（`2:3` 为 `58×87px`），整体高度降至 `152px`（`1280×720` 下占比 `21.1%`），并修复浅色模式透明透色问题；内置 10 种几何插画风格、电影/游戏各 23 项纯本地 SVG 示例海报（已排 18 / 待排 5），点击「开始我的榜单」仍创建真正空白榜单且绝不覆盖已有存档。

## 本地存档与多标签页

榜单和本地图片保存在**当前浏览器的 IndexedDB**，应用不会将它们上传到服务端。使用在线搜索时，搜索词会经服务端发送到对应的数据源。远程封面通过同源图片代理获取。不同域名、浏览器或无痕会话之间不共享存档。**清除站点数据（含 IndexedDB）或删除浏览器配置可能移除存档**，请定期使用「备份 / 模板 → 导出完整备份 JSON」。

首次打开新版时，浏览器会在同一个 IndexedDB 事务内将旧版整组存档迁移为按榜单存储。迁移失败会回滚。新旧版本的 JSON 备份格式保持兼容。升级时请刷新其他已打开的旧版页面。若要回退到旧版应用，请提前逐榜导出完整备份，旧版不能直接读取新版的本地索引。

- **读取失败**时，示例榜单只在本页临时使用。若在临时榜单上做了修改，请先导出完整备份，再点「重试读取」重新载入。
- **写入失败**时，先保留当前页面。可以导出备份，解决存储问题后点「重试保存」。
- 多个标签页可以分别编辑不同榜单。同一榜单发生冲突时，先保存的版本会保留，另一页可点「保留为副本」。过期的删除请求也会被拦截。
- 搜索结果按来源和作品 ID 识别。重复点击已有作品时，选择「再次添加」才会创建另一张卡片。

## 本地开发

开发与 CI 使用 Node.js 24 LTS。仓库已包含 `package-lock.json`，首次复现推荐使用 `npm ci` 进行确定性安装。

**macOS / Linux：**

```bash
npm ci                       # 或 npm install
cp .env.example .env.local   # 可选：填写 TMDB_API_KEY
npm run dev
```

**Windows PowerShell：**

```powershell
npm ci                       # 或 npm install
Copy-Item .env.example .env.local   # 可选：填写 TMDB_API_KEY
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

跨引擎复测时先执行 `npx playwright install webkit firefox`，再分别设置环境变量 `PLAYWRIGHT_BROWSER=webkit` 或 `PLAYWRIGHT_BROWSER=firefox` 运行 `npm run test:e2e`。两者跳过依赖 Chromium CDP 的三项连续手势测试。Firefox 的横屏测试使用触摸和视口尺寸模拟。CI 另用 WebKit 检查位图下载、失败重试、焦点和排序。手机验收仍需用实体设备保存 PNG 并重新打开原图，检查首尾封面、编号和片名。

CI 使用 Node.js 24、`npm ci` 和独立 ESLint CLI，并通过 `npm audit --omit=dev --audit-level=high` 检查生产依赖。Next.js 15 的 PostCSS 依赖由 `package.json` 的 `overrides` 统一到项目声明的 8.5.x 版本。更新 Next.js 后请用 `npm ls postcss` 和 `npm audit` 复核是否仍需覆盖。

## 搜索与封面接口

| GET 请求 | 行为 |
| --- | --- |
| `/api/search/game?q=星际拓荒` | Bangumi + Steam 双引擎免 Key 搜索。自动桥接中文名至 Steam App 并优先提供 `2:3` 竖版高清封面，同时支持主机独占游戏。 |
| `/api/search/movie?q=电影名` | TMDB 中文搜索。无密钥时返回 HTTP 503、`TMDB_NOT_CONFIGURED` 和中文提示，仍可上传或粘贴。 |
| `/api/image-proxy?url=编码后的图片地址` | 仅接受契约中的七个 HTTPS 主机（含 `lain.bgm.tv`），连接时检查公网 IP，不跟随重定向。只接收 JPEG、PNG、WebP、AVIF 和 GIF，最大 4 MiB。 |

游戏搜索单个来源不可用时返回 HTTP 200、`PARTIAL_RESULTS` 和中文提示，保留其他来源的结果并允许重试。两个来源均失败时返回 HTTP 502、`UPSTREAM_ERROR`。

搜索词长度为 1～100 个字符。成功响应的 `results` 列表包含 `source`、`externalId`、`title`、`landscape` 和 `portrait`，有资料时附带年份及副标题。

启用 TMDB 并对外提供服务前，请按 [TMDB 要求](https://developer.themoviedb.org/docs/faq) 在关于或致谢区域展示其官方标志与声明。未配置密钥时可使用本地上传和粘贴。

This product uses the TMDB API but is not endorsed or certified by TMDB.

## 环境变量说明（可选）

详见 [`.env.example`](./.env.example)：

| 变量名 | 是否必需 | 当前代码状态与说明 |
| --- | --- | --- |
| `TMDB_API_KEY` | 可选 | 当前**唯一实际读取**的环境变量，用于服务端 `/api/search/movie` 在线搜电影；未配置时返回 HTTP 503 并优雅降级为本地上传/粘贴 |
| `RAWG_API_KEY` | 预留（未读取） | 当前代码未使用。游戏搜索已默认采用 **Bangumi + Steam 免 Key 双引擎** |
| `NEXT_PUBLIC_SITE_URL` | 预留（未读取） | 当前代码未使用，预留作站点基础地址配置 |

## 一键部署到 Vercel（免费）

1. 将本仓库推送或 Fork 到你的 GitHub 账号；
2. 点击上方「Deploy with Vercel」按钮（已移除必填环境变量参数，免填 Key 即可直接部署），或在 [Vercel](https://vercel.com) 中选择 **Add New Project** 导入仓库；
3. 如需开启在线电影搜索，可在部署后前往 **Project Settings → Environment Variables** 填入 `TMDB_API_KEY`（可选）并重新部署；
4. 点击 **Deploy**，即可获得可公开分享的 HTTPS 网址。

## 浏览器兼容性与已知限制

- **桌面浏览器**：Chrome `159`、Edge `159`、Playwright Chromium `161`、WebKit `27.2` 与 Firefox `162` 均已通过自动化回归（WebKit/Firefox 跳过 3 项依赖 Chromium CDP 的连续触摸注入用例）。
- **移动端**：提供独立底栏、待排抽屉与低高度横屏适配；实体 iPhone Safari 与低性能 Android Chrome 的相册保存/重开 PNG 验收尚待完成。
- **高清导出限制**：画布安全上限为宽 `6400 px`、高 `12000 px`、总面积 `4800 万`像素；超限会自动降级倍率并提示实际尺寸。若 `1×` 仍超限，请隐藏空档位或改用紧凑分享。
- **本地存档**：不同域名/浏览器/无痕模式间不共享 IndexedDB；回退到旧版本前请逐榜导出完整备份 JSON。

## 协作开发与文档

- 架构红线、视觉令牌与阶段记录见 [`AGENTS.md`](./AGENTS.md)。
- 变更记录见 [`CHANGELOG.md`](./CHANGELOG.md)，安全边界与漏洞反馈见 [`SECURITY.md`](./SECURITY.md)，贡献规范见 [`CONTRIBUTING.md`](./CONTRIBUTING.md)。
- 查看 [v1.0.0 发布说明](./docs/Release-Notes-v1.0.0.md)和[可选的手机真机测试步骤](./docs/Stage10-Device-Checklist.md)。

## 开源许可与素材声明

- 项目源代码与内置原创几何插画 SVG 示例榜单采用 [MIT License](./LICENSE) © 2026 九龙浦 (`xingdengfeng7-maker`)。
- 通过在线搜索获取或由用户自行上传/粘贴的第三方电影海报、游戏封面等素材，其版权归原权利人所有，本项目不提供也不转移其版权。
