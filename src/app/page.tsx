import { Clapperboard, Gamepad2, Layers, Sparkles } from "lucide-react";
import { DEFAULT_TIERS, MODE_PRESETS, createBoard } from "@/lib/presets";
import type { BoardMode } from "@/types/rank";

const MODES: BoardMode[] = ["movie", "game", "custom"];

export default function HomePage() {
  const currentYear = new Date().getFullYear();
  const sampleBoard = createBoard("movie", currentYear);

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-16">
      <header className="mb-10 flex flex-col gap-4">
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-muted">
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          <span>Stage 1 骨架就绪 · movie-game-rank v0.1.0</span>
        </div>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          从夯到拉 · 电影与游戏排行工作台
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-muted">
          面向个人年度总结与开源分享的双模式 Tier List 工具。项目骨架、核心类型契约与
          <code className="mx-1 rounded bg-surface-elevated px-1.5 py-0.5 text-sm text-foreground">
            AGENTS.md
          </code>
          双工具协作规范已完成，下一阶段（Stage 2）将上线完整拖拽排序与高清 PNG 导图功能。
        </p>
      </header>

      <section
        aria-label="默认五档色板预览"
        className="mb-8 overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl shadow-black/30"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div>
            <p className="text-sm font-semibold">{sampleBoard.title}</p>
            <p className="text-xs text-muted">{sampleBoard.subtitle}</p>
          </div>
          <span className="rounded-md border border-border bg-surface-elevated px-2.5 py-1 text-xs text-muted">
            Schema v{sampleBoard.schemaVersion}
          </span>
        </div>

        <div className="divide-y divide-border">
          {DEFAULT_TIERS.map((tier) => (
            <div key={tier.label} className="flex min-h-[68px] items-stretch">
              <div
                className="flex w-28 shrink-0 items-center justify-center px-3 text-center text-base font-bold text-white"
                style={{ backgroundColor: tier.color }}
              >
                {tier.label}
              </div>
              <div className="flex flex-1 items-center justify-between px-5 py-3 text-sm text-muted">
                <span>等待 Stage 2 接入 @dnd-kit 作品卡片拖拽槽位</span>
                <span className="font-mono text-xs opacity-75">{tier.color}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section
        aria-label="支持模式预设"
        className="grid gap-4 sm:grid-cols-3"
      >
        {MODES.map((mode) => {
          const preset = MODE_PRESETS[mode];
          const Icon =
            mode === "movie"
              ? Clapperboard
              : mode === "game"
                ? Gamepad2
                : Layers;
          return (
            <div
              key={mode}
              className="rounded-xl border border-border bg-surface p-5 transition-colors hover:border-muted/50"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-elevated text-foreground">
                  <Icon className="h-4 w-4" />
                </div>
                <span className="rounded bg-surface-elevated px-2 py-0.5 font-mono text-xs text-muted">
                  {preset.defaultAspectRatio}
                </span>
              </div>
              <h2 className="text-sm font-semibold">{preset.label}</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {preset.description}
              </p>
            </div>
          );
        })}
      </section>
    </main>
  );
}
