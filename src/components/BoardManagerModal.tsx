"use client";

import React, { useState } from "react";
import {
  Clapperboard,
  Copy,
  Gamepad2,
  Layers,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { BoardMode, RankBoard } from "@/types/rank";
import { MODE_PRESETS } from "@/lib/presets";
import { cn } from "@/lib/utils";

const MODES: BoardMode[] = ["movie", "game", "custom"];
const YEAR_OPTIONS = [2028, 2027, 2026, 2025, 2024, 2023, 2022];

interface BoardManagerModalProps {
  open: boolean;
  boards: RankBoard[];
  activeBoardId: string;
  onClose: () => void;
  onSelectBoard: (boardId: string) => void;
  onCreateBoard: (mode: BoardMode, year: number) => void;
  onDuplicateBoard: (boardId: string) => void;
  onDeleteBoard: (boardId: string) => void;
}

export function BoardManagerModal({
  open,
  boards,
  activeBoardId,
  onClose,
  onSelectBoard,
  onCreateBoard,
  onDuplicateBoard,
  onDeleteBoard,
}: BoardManagerModalProps) {
  const [newMode, setNewMode] = useState<BoardMode>("movie");
  const [newYear, setNewYear] = useState<number>(2026);

  if (!open) return null;

  const sortedBoards = [...boards].sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year;
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  return (
    <div
      data-export-ignore="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="管理年度榜单"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-foreground">年度榜单管理</h2>
            <p className="text-xs text-muted">
              所有榜单自动保存于浏览器 IndexedDB，可按年份持续沉淀
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 新建榜单栏 */}
        <div className="border-b border-border bg-surface-elevated/60 px-5 py-4">
          <p className="mb-2.5 text-xs font-semibold text-foreground">新建榜单</p>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={newYear}
              onChange={(e) => setNewYear(Number(e.target.value))}
              className="rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground outline-none focus:border-amber-400"
            >
              {YEAR_OPTIONS.map((year) => (
                <option key={year} value={year}>
                  {year} 年
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-lg border border-border bg-surface p-0.5">
              {MODES.map((mode) => {
                const Icon =
                  mode === "movie"
                    ? Clapperboard
                    : mode === "game"
                      ? Gamepad2
                      : Layers;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setNewMode(mode)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                      newMode === mode
                        ? "bg-foreground text-canvas"
                        : "text-muted hover:text-foreground",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {MODE_PRESETS[mode].shortLabel}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                onCreateBoard(newMode, newYear);
                onClose();
              }}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-red-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-600"
            >
              <Plus className="h-3.5 w-3.5" />
              创建并切换
            </button>
          </div>
        </div>

        {/* 榜单列表 */}
        <div className="flex-1 overflow-y-auto p-5">
          <div className="grid gap-2.5">
            {sortedBoards.map((board) => {
              const isActive = board.id === activeBoardId;
              const rankedCount = board.tiers.reduce(
                (acc, tier) => acc + tier.itemIds.length,
                0,
              );
              const totalItems = Object.keys(board.items).length;
              const Icon =
                board.mode === "movie"
                  ? Clapperboard
                  : board.mode === "game"
                    ? Gamepad2
                    : Layers;

              return (
                <div
                  key={board.id}
                  onClick={() => {
                    onSelectBoard(board.id);
                    onClose();
                  }}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors",
                    isActive
                      ? "border-amber-400/70 bg-amber-400/5"
                      : "border-border bg-canvas/50 hover:bg-surface-elevated",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-elevated text-foreground">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {board.title}
                        </p>
                        {isActive ? (
                          <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-500 dark:text-amber-400">
                            当前
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {board.year} · {MODE_PRESETS[board.mode].shortLabel} · 比例{" "}
                        {board.aspectRatio} · 已排 {rankedCount}/{totalItems} 项
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      title="复制此榜单"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicateBoard(board.id);
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-foreground"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={boards.length <= 1}
                      title="删除此榜单"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteBoard(board.id);
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-red-500/10 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
