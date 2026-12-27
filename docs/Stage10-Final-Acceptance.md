# Stage 10 最终验收报告

- **项目**：`movie-game-rank`（从夯到拉）
- **桌面测试基线**：`f9c28c9ef834db02d4fb59443bd71ba2a1bf8abc`（包含 Stage 9.6 核心修复提交 `c2ddf046e3673379d62282bcb618fc526ff8ca9c`）
- **验收日期**：2026-12-27 ~ 2026-12-28（UTC+8）
- **测试环境**：Windows PC，Node.js `v26.15.1`（注：CI 使用 Node.js `24` LTS），npm `11.21.3`；Chrome `159.0.8154.113`、Edge `159.0.4402.78`、Playwright Chromium `161.0.8219.4`、WebKit `27.2`、Firefox `162.0.1`
- **发布结论**：**GO · v1.0.0 正式发布**。维护者确认本版以桌面 Chrome、Edge 和 Playwright Firefox、WebKit 为核心验收范围。实体 iPhone Safari 与低性能 Android Chrome 尚未实测，不作为本版发布前提。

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

- 实体 iPhone Safari 与低性能 Android Chrome 均未实测。Playwright WebKit 和桌面 4× CPU 降速结果只反映对应测试环境。
- 后续可按[真机验收清单](./Stage10-Device-Checklist.md)检查手机保存和重开原始 PNG 的效果。

---

## 3. Stage 9.6 高清导出压力复测（位图分批合成链路）

测试数据：Stage 9 的 `100-five.json` 与 `100-single.json`（100 张独立编号 `600×900` WebP），以及动态生成的 100 张混合格式（WebP + JPEG + PNG）。所有导出 PNG 均通过头尾签名校验与目视核验，离屏节点 `[data-export-offscreen]` 残留均为 **`0`**。

| 环境（明确性质） | 样本 / 布局 / 倍率 | 三次连续耗时（ms） | PNG 尺寸（px） | 大小（MB） | 封面完整性 |
| --- | --- | --- | --- | ---: | --- |
| 桌面 Chrome `159`（非真机） | `100-five` 标准宽版 `2×` | 1438 / 193 / 199 | `2400×2946` | 6.93 | 完整（目视 100/100 无漏图无接缝） |
| 桌面 Chrome `159`（非真机） | `100-five` 紧凑分享 `3×` | 1222 / 190 / 188 | `2532×5748` | 12.16 | 完整（像素误差见下方） |
| 桌面 Chrome `159`（非真机） | `100-single` 标准宽版 `2×` | 915 / 190 / 169 | `2400×3104` | 6.87 | 完整 |
| 桌面 Chrome `159`（非真机） | `100-single` 紧凑分享 `3×` | 1064 / 184 / 189 | `2532×5211` | 11.98 | 完整 |
| **WebKit `27.2` 引擎回归（非真机）** | `100-five` 标准宽版 `2×` | 3392 / 218 / 92 | `2400×2946` | 5.13 | **完整（目视 `No. 0`–`No. 99` 全在）** |
| **WebKit `27.2` 引擎回归（非真机）** | `100-single` 紧凑分享 `3×` | 3732 / 231 / 85 | `2532×5211` | 8.70 | **完整（目视 `No. 0`–`No. 99` 全在）** |
| 桌面 Chrome 4× CPU 降速（模拟） | `100-five` 标准宽版 `2×` | 4545 / 250 / 211 | `2400×2946` | 6.93 | 合法签名 PNG |
| 桌面 Chrome 4× CPU 降速（模拟） | `100-five` 紧凑分享 `3×` | 4945 / 232 / 216 | `2532×5748` | 12.16 | 合法签名 PNG |
| 桌面 Chrome `159`（混合格式） | 100 张 WebP/JPEG/PNG 标准 `2×` | 538 | `2400×2946` | 1.44 | 逐卡抽样 **100 / 100** 通过 |

> **注**：`Stage 9.6` 新链路导出的 `chrome-100-five-std2x-A.png`、`webkit-100-five-std2x-A.png` 与 `webkit-100-single-compact3-A.png` 均已通过目视放大核验，WebKit 下再无 `foreignObject` 位图缺失问题。改用 `createImageBitmap` + `drawImage` 分批合成后，与Stage 9 参照图整图像素对照平均绝对误差（MAE，0–255）如下：
> - Chrome `100-five` 标准 2×：MAE `1.878`（`>45` 像素占比 `1.38%`）；紧凑 3×：MAE `1.873`（`1.156%`）
> - Chrome `100-single` 标准 2×：MAE `1.781`（`1.31%`）；紧凑 3×：MAE `2.058`（`1.276%`）
> - WebKit `27.2` `100-five` 标准 2×：MAE `3.745`（`4.047%`）；`100-single` 紧凑 3×：MAE `3.919`（`2.944%`）
> （差异源自高频噪点测试图在 `drawImage` 与旧 SVG `foreignObject` 管线间的正常抗锯齿与重采样差别，尺寸、布局、编号与封面完整性均完全一致。）

---

## 4. 桌面视口、Stage 9.6 专项与数据安全

- **15 个代表视口**（`320×568` 至 `1920×1080`）：全部零横向溢出，顶栏状态均可见“已保存”；`320×568` 与 `390×844` 的「更多操作」菜单内均包含“已保存”文字反馈。
- **Stage 9.6 回归**：WebKit 位图分批合成、逐卡漏画中止与重试恢复、卡片内按钮 Enter/Space 不误触发拖拽、模态焦点循环与恢复、窄屏保存反馈与 IndexedDB 持久化/事务回滚/跨页冲突全部通过。
- **敏感信息扫描**：Stage 10 检查未发现真实密钥或 Token。环境文件仅跟踪 `.env.example`。正式版已移除含本机路径的过程交接文档。

---

## 5. GitHub Actions 与部署记录

[PR #1](https://github.com/xingdengfeng7-maker/movie-game-rank/pull/1) 的两次桌面验收记录均通过 Ubuntu、Node.js 24、Chromium 54 项和 WebKit 8 项检查。

| 验收提交 | GitHub Actions | 结果 |
| --- | --- | --- |
| `7dd8d0a` | [52136433590](https://github.com/xingdengfeng7-maker/movie-game-rank/actions/runs/52136433590) | 通过 |
| `3907ade` | [52137064472](https://github.com/xingdengfeng7-maker/movie-game-rank/actions/runs/52137064472) | 通过 |

以上记录对应发布前的验收提交。正式版以 [v1.0.0 标签](https://github.com/xingdengfeng7-maker/movie-game-rank/tree/v1.0.0) 对应的提交为准，可在 [main 构建记录](https://github.com/xingdengfeng7-maker/movie-game-rank/actions/workflows/ci.yml?query=branch%3Amain)中核对。生产站点为 [movie-game-rank.vercel.app](https://movie-game-rank.vercel.app)。

---

## 6. 缺陷记录与发布范围

- 桌面验收未发现未解决的 P0 或 P1 缺陷。
- 本机使用 Node.js 26，远端 CI 使用 Node.js 24。安装时有 ESLint 8 开发工具弃用提示，验收时依赖审计未发现漏洞。
- 正式版在 README 和电影搜索弹窗补充了 TMDB 非官方声明。
- 手机端仍需实测大榜单导出、保存和重开，详见[发布说明](./Release-Notes-v1.0.0.md)。
