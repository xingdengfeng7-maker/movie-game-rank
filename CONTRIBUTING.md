# 贡献指引（CONTRIBUTING）

感谢关注 `movie-game-rank`。架构红线、目录规范与视觉令牌请先阅读 [`AGENTS.md`](./AGENTS.md)。

## 本地开发环境

- Node.js 24 LTS（与 CI 一致）
- 使用锁文件安装依赖：`npm ci`
- 启动开发服务：`npm run dev`（可选复制 `.env.example` 为 `.env.local` 配置 `TMDB_API_KEY`）

## 提交前校验

提交改动前请在仓库根目录运行并确保全部退出码为 0：

```sh
npm run typecheck
npm run lint
npm run build
npm run test:e2e
git diff --check
```

- 默认 Playwright 测试使用 `127.0.0.1:3210` 与模拟数据，无需真实密钥。
- Windows PowerShell 中如遇已安装 Chrome，会自动使用系统 Chrome；否则可先执行 `npx playwright install chromium`。

## 规范与安全边界

- Commit 消息遵循 Conventional Commits（`feat:`、`fix:`、`docs:`、`test:`、`chore:` 等）。
- **禁止**提交 `.env.local` 或任何真实 API Key。
- **禁止**放宽 `/api/image-proxy` 的 HTTPS 域名白名单、公网 IP 校验、重定向拦截与大小/MIME 限制。
- 涉及 `src/types/rank.ts` 的 `RankBoard` / `TemplatePackage` 字段变更时，须保持 `schemaVersion` 向前兼容并提供迁移逻辑。
- 仅修改与当前任务相关的最小范围；如需调整默认视觉令牌或档位配色，请先在 Issue 中讨论。
