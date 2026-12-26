"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Clapperboard,
  Copy,
  Gamepad2,
  Layers,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { BoardMode, RankBoard } from "@/types/rank";
import { MODE_PRESETS, getCurrentYear, getYearOptions } from "@/lib/presets";
import { cn } from "@/lib/utils";

const MODES: BoardMode[] = ["movie", "game", "custom"];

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

function formatUpdatedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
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
  const currentYear = getCurrentYear();
  const yearOptions = useMemo(() => getYearOptions(currentYear), [currentYear]);

  const [newMode, setNewMode] = useState<BoardMode>("movie");
  const [newYear, setNewYear] = useState<number>(currentYear);
  const [customYear, setCustomYear] = useState<string>("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setNewYear(getCurrentYear());
      setCustomYear("");
      setConfirmDeleteId(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const groupedByYear = new Map<number, RankBoard[]>();
  const sortedBoards = [...boards].sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
  for (const board of sortedBoards) {
    const list = groupedByYear.get(board.year) ?? [];
    list.push(board);
    groupedByYear.set(board.year, list);
  }

  const resolvedYear = (() => {
    const trimmed = customYear.trim();
    if (!trimmed) return newYear;
    const parsed = Number(trimmed);
    if (Number.isInteger(parsed) && parsed >= 1950 && parsed <= currentYear + 10) {
      return parsed;
    }
    return newYear;
  })();

  const customYearInvalid =
    customYear.trim().length > 0 &&
    (!Number.isInteger(Number(customYear.trim())) ||
      Number(customYear.trim()) < 1950 ||
      Number(customYear.trim()) > currentYear + 10);

  return (
    <div
      data-export-ignore="true"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="管理年度榜单"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-border bg-surface shadow-2xl sm:rounded-2xl pb-[max(0rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-foreground">年度榜单管理</h2>
            <p className="text-xs text-muted">
              数据保存于当前浏览器 IndexedDB，新建为空榜单、互不影响
            </p>
          </div>
          <button
            type="button"
            aria-label="关闭榜单管理"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 新建榜单栏 */}
        <div className="border-b border-border bg-surface-elevated/60 px-5 py-3.5">
          <p className="mb-2 text-xs font-semibold text-foreground">新建榜单</p>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="选择年份"
              value={newYear}
              onChange={(e) => {
                setNewYear(Number(e.target.value));
                setCustomYear("");
              }}
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground outline-none focus:border-amber-400"
            >
              {yearOptions.map((year) => (
                <option key={year} value={year}>
                  {year} 年
                </option>
              ))}
            </select>

            <input
              type="number"
              min={1950}
              max={currentYear + 10}
              placeholder="其他年份"
              aria-label="自定义年份"
              value={customYear}
              onChange={(e) => setCustomYear(e.target.value)}
              className={cn(
                "w-24 rounded-lg border bg-surface px-2.5 py-1.5 text-xs text-foreground outline-none placeholder:text-muted/70 focus:border-amber-400",
                customYearInvalid ? "border-red-500" : "border-border",
              )}
            />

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
                      "inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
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
              disabled={customYearInvalid}
              onClick={() => {
                onCreateBoard(newMode, resolvedYear);
                onClose();
              }}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-red-500 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-600 disabled:opacity-45"
            >
              <Plus className="h-3.5 w-3.5" />
              创建并切换
            </button>
          </div>
          {customYearInvalid ? (
            <p className="mt-1.5 text-[11px] text-red-500">
              请输入 1950～{currentYear + 10} 之间的整数年份。
            </p>
          ) : null}
        </div>

        {/* 按年份分组的榜单列表 */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <div className="space-y-4">
            {Array.from(groupedByYear.entries()).map(([year, list]) => (
              <div key={year}>
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-[11px] font-bold tracking-wider text-muted">
                    {year} 年
                  </span>
                  <span className="text-[11px] text-muted/75">{list.length} 份榜单</span>
                </div>
                <div className="grid gap-2">
                  {list.map((board) => {
                    const isActive = board.id === activeBoardId;
                    const isConfirming = confirmDeleteId === board.id;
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
                        className={cn(
                          "rounded-xl border transition-colors",
                          isActive
                            ? "border-amber-400/70 bg-amber-400/5"
                            : "border-border bg-canvas/50 hover:bg-surface-elevated/80",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 p-3">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectBoard(board.id);
                              onClose();
                            }}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left"
                          >
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-elevated text-foreground">
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <p className="truncate text-sm font-semibold text-foreground">
                                  {board.title}
                                </p>
                                {isActive ? (
                                  <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                                    当前
                                  </span>
                                ) : null}
                                {board.isDemo ? (
                                  <span className="shrink-0 rounded bg-surface-elevated px-1.5 py-0.5 text-[10px] font-medium text-muted">
                                    示例
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-0.5 truncate text-[11px] text-muted">
                                {MODE_PRESETS[board.mode].shortLabel} · {board.aspectRatio} · 已排{" "}
                                {rankedCount}/{totalItems} 项
                                {board.updatedAt ? ` · 更新于 ${formatUpdatedAt(board.updatedAt)}` : ""}
                              </p>
                            </div>
                          </button>

                          <div className="flex shrink-0 items-center gap-1 border-l border-border/70 pl-2">
                            <button
                              type="button"
                              title="复制此榜单"
                              aria-label={`复制 ${board.title}`}
                              onClick={() => onDuplicateBoard(board.id)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-foreground"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={boards.length <= 1}
                              title="删除此榜单"
                              aria-label={`删除 ${board.title}`}
                              onClick={() =>
                                setConfirmDeleteId(isConfirming ? null : board.id)
                              }
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-red-500/10 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {isConfirming ? (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-red-500/25 bg-red-500/10 px-3 py-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 text-red-700 dark:text-red-200">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-500" />
                              确认删除此榜单？删除整个榜单不可撤销。
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-md border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground"
                              >
                                取消
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDeleteId(null);
                                  onDeleteBoard(board.id);
                                }}
                                className="rounded-md bg-red-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-600"
                              >
                                确认删除
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
