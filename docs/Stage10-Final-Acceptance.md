# Stage 10 最终验收报告

- **项目**：`movie-game-rank`（从夯到拉）
- **最终候选基线**：`f9c28c9ef834db02d4fb59443bd71ba2a1bf8abc`（包含 Stage 9.6 核心修复提交 `c2ddf046e3673379d62282bcb618fc526ff8ca9c`）
- **验收日期**：2026-12-27 ~ 2026-12-28（UTC+8）
- **测试环境**：Windows PC，Node.js `v26.15.1`（注：CI 使用 Node.js `24` LTS），npm `11.21.3`；Chrome `159.0.8154.113`、Edge `159.0.4402.78`、Playwright Chromium `161.0.8219.4`、WebKit `27.2`、Firefox `162.0.1`
- **发布结论**：**🟡 CONDITIONAL GO（建议先以 `v1.0.0-rc.1` 推进真机补验，暂不正式发布 `v1.0.0`）**

---

## 1. 自动化测试与构建结果

- **隔离干净副本验证**（`git archive` 导出，验证后已清理）：`npm ci`（`377` 包新增，EXIT 0）、`npm audit --omit=dev --audit-level=high`（`0 vulnerabilities`，EXIT 0）、`npm run typecheck`（EXIT 0）、`npm run lint`（独立 ESLint CLI `--max-warnings 0`，EXIT 0）、`npm run build`（首页 `120 kB` / First Load JS `223 kB`，EXIT 0）。主仓库补跑完整 `npm audit` 为 `0 vulnerabilities`（EXIT 0）。

| 引擎 / 套件 | 命令 / 版本 | 结果 | 耗时 | 跳过 / 备注 |
| --- | --- | --- | --- | --- |
| Chromium / Chrome | `npm run test:e2e`（Chrome `159`） | **54 passed / 0 failed** | 33.3s | 0 skipped |
| Microsoft Edge | `PLAYWRIGHT_CHANNEL=msedge npm run test:e2e`（Edge `159`） | **54 passed / 0 failed** | 35.2s | 0 skipped |
| Playwright WebKit 全量 | `PLAYWRIGHT_BROWSER=webkit npm run test:e2e`（WebKit `27.2`） | **51 passed / 0 failed** | 50.6s | 3 skipped（需 Chromium CDP 的连续触摸用例） |
| Playwright WebKit CI 筛选 | `--grep "位图\|大榜单漏画\|首次快捷\|卡片内按钮\|榜单管理、搜索\|拖过多档"` | **8 passed / 0 failed** | 25.9s | 确认 CI 筛选精准命中 8 项，非零测试假通过 |
| Playwright Firefox 全量 | `PLAYWRIGHT_BROWSER=firefox npm run test:e2e`（Firefox `162.0.1`） | **51 passed / 0 failed** | 54.1s | 3 skipped（需 Chromium CDP 的连续触摸用例） |
| Steam 实网抽验 | `TEST_LIVE_STEAM=1 npx playwright test tests/api.spec.ts -g "Steam 实网"` | **1 passed / 0 failed** | 5.5s | 当次实网可用 |

---

## 2. 真机验收状态

- **实体 iPhone Safari**：**未测**（本机无实体 iPhone 接入；绝不使用 Playwright WebKit 或视口模拟冒充真机）。
- **低性能实体 Android Chrome**：**未测**（本机无 `adb`、无实体 Android 接入；桌面 4× CPU 降速模拟仅作补充参考）。
- **操作清单**：已提供 [Stage10-Device-Checklist.md](./Stage10-Device-Checklist.md)，持机人可按步骤直接补验并回传原始 PNG 与截屏。

---

## 3. Stage 9.6 高清导出压力复测（位图分批合成链路）

测试数据：官方 `Stage9/fixtures/100-five.json` 与 `100-single.json`（100 张独立编号 `600×900` WebP），以及动态生成的 100 张混合格式（WebP + JPEG + PNG）。所有导出 PNG 均通过头尾签名校验与目视核验，离屏节点 `[data-export-offscreen]` 残留均为 **`0`**。

| 环境（明确性质） | 样本 / 布局 / 倍率 | 三次连续耗时（ms） | PNG 尺寸（px） | 大小（MB） | 封面完整性 |
| --- | --- | --- | --- | ---: | --- |
| 桌面 Chrome `159`（非真机） | `100-five` 标准宽版 `2×` | 1438 / 193 / 199 | `2400×2946` | 6.93 | 完整（目视 100/100 无漏图无接缝） |
| 桌面 Chrome `159`（非真机） | `100-five` 紧凑分享 `3×` | 1222 / 190 / 188 | `2532×5748` | 12.16 | 完整（待对照均值误差记录） |
| 桌面 Chrome `159`（非真机） | `100-single` 标准宽版 `2×` | 915 / 190 / 169 | `2400×3104` | 6.87 | 完整 |
| 桌面 Chrome `159`（非真机） | `100-single` 紧凑分享 `3×` | 1064 / 184 / 189 | `2532×5211` | 11.98 | 完整 |
| **WebKit `27.2` 引擎回归（非真机）** | `100-five` 标准宽版 `2×` | 3392 / 218 / 92 | `2400×2946` | 5.13 | **完整（目视 `No. 0`–`No. 99` 全在）** |
| **WebKit `27.2` 引擎回归（非真机）** | `100-single` 紧凑分享 `3×` | 3732 / 231 / 85 | `2532×5211` | 8.70 | **完整（目视 `No. 0`–`No. 99` 全在）** |
| 桌面 Chrome 4× CPU 降速（模拟） | `100-five` 标准宽版 `2×` | 4545 / 250 / 211 | `2400×2946` | 6.93 | 合法签名 PNG |
| 桌面 Chrome 4× CPU 降速（模拟） | `100-five` 紧凑分享 `3×` | 4945 / 232 / 216 | `2532×5748` | 12.16 | 合法签名 PNG |
| 桌面 Chrome `159`（混合格式） | 100 张 WebP/JPEG/PNG 标准 `2×` | 538 | `2400×2946` | 1.44 | 逐卡抽样 **100 / 100** 通过 |

> **注**：`Stage 9.6` 新链路导出的 `chrome-100-five-std2x-A.png`、`webkit-100-five-std2x-A.png` 与 `webkit-100-single-compact3-A.png` 均已通过目视放大核验，WebKit 下再无 `foreignObject` 位图缺失问题。改用 `createImageBitmap` + `drawImage` 分批合成后，与官方 `Stage9/reference/` 参照图整图像素对照平均绝对误差（MAE，0–255）如下：
> - Chrome `100-five` 标准 2×：MAE `1.878`（`>45` 像素占比 `1.38%`）；紧凑 3×：MAE `1.873`（`1.156%`）
> - Chrome `100-single` 标准 2×：MAE `1.781`（`1.31%`）；紧凑 3×：MAE `2.058`（`1.276%`）
> - WebKit `27.2` `100-five` 标准 2×：MAE `3.745`（`4.047%`）；`100-single` 紧凑 3×：MAE `3.919`（`2.944%`）
> （差异源自高频噪点测试图在 `drawImage` 与旧 SVG `foreignObject` 管线间的正常抗锯齿与重采样差别，尺寸、布局、编号与封面完整性均完全一致。）

---

## 4. 桌面视口、Stage 9.6 专项与数据安全

- **15 个代表视口**（`320×568` 至 `1920×1080`）：全部零横向溢出，顶栏状态均可见“已保存”；`320×568` 与 `390×844` 的「更多操作」菜单内均包含“已保存”文字反馈。
- **Stage 9.6 回归**：WebKit 位图分批合成、逐卡漏画中止与重试恢复、卡片内按钮 Enter/Space 不误触发拖拽、模态焦点循环与恢复、窄屏保存反馈与 IndexedDB 持久化/事务回滚/跨页冲突全部通过。
- **敏感信息扫描**：待推送历史与跟踪文件**零真实密钥、零 Token、仅跟踪 `.env.example`**。发现一处非凭据路径提示：`docs/Stage10-Antigravity-Prompt.md:19` 包含本机目录路径，建议发布前评估是否保留。

---

## 5. GitHub Actions CI 与 Vercel 部署一致性

- **GitHub `origin/main`**：`9f41c6f28e21da72ee880e6113e6ce2256292d78`（未推送 `main`，未打任何 tag 或发布 Release）。
- **Vercel 线上地址 `https://movie-game-rank.vercel.app`**：只读探测返回 HTTP 200，仍为旧部署（早于 Stage 7–9.6，尚未包含 Stage 9.6 修复）；线上 `/api/search/game?q=星际拓荒` 返回 12 条，`/api/search/movie?q=盗梦空间` 返回 HTTP 200（说明线上已配置 `TMDB_API_KEY`，须确保遵循 TMDB 官方署名要求）。
- **GitHub Actions CI（非生产 Draft PR 验证）**：
  - 分支 / PR：`stage10/rc-ci` → [Draft PR #1](https://github.com/xingdengfeng7-maker/movie-game-rank/pull/1)（未合并 `main`）
  - 对应候选代码提交：`7dd8d0a545a69e739864f50b34fa9d052358c5a6`
  - Run ID / URL：[`52136433590`](https://github.com/xingdengfeng7-maker/movie-game-rank/actions/runs/52136433590)（Job `161215013996`，耗时 `3m41s`）
  - 运行环境与结果：Ubuntu Latest + Node.js `v24.24.0`；`npm ci` / 生产依赖审计（`0 vulnerabilities`）/ Typecheck / ESLint / Build / Chromium E2E（**54 passed / 0 failed**，1.2m）/ WebKit `--grep`（**8 passed / 0 failed**，1.3m）→ **`SUCCESS`**
  - Vercel Preview URL：[`https://movie-game-rank-git-stage10-rc-ci-movie-d45b.vercel.app`](https://movie-game-rank-git-stage10-rc-ci-movie-d45b.vercel.app)（`Ready`，未改动正式生产域名）

---

## 6. 缺陷记录与最终建议

- **P0**：无。
- **P1**：无新代码缺陷（实体 iPhone Safari 与低性能 Android 真机验收缺失为发布准入阻塞项）。
- **P2**：
  - 本机 Node 为 `v26.15.1`（CI 为 Node `24` LTS，以托管 CI 结果为准）；
  - `npm ci` 有 ESLint 8 开发工具弃用提示（`npm audit` 为 `0 vulnerabilities`）；
  - `docs/Stage10-Antigravity-Prompt.md:19` 含本机目录路径（非密钥，来自交接提示词提交 `f9c28c9`）；
  - 线上 `movie-game-rank.vercel.app` 已启用 `TMDB_API_KEY`，公开提供服务前须按 TMDB 规范展示官方标志与声明。
- **P3**：无。
- **最终建议**：**🟡 CONDITIONAL GO（候选可用，正式发布条件尚未齐备）**。在完成实体 iPhone Safari 与低性能 Android 真机补验并确认用户授权前，不创建 `v1.0.0` 标签、不发布正式 GitHub Release、不推送 `origin/main`。
