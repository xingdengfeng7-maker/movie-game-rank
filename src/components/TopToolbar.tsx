"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Clapperboard,
  Download,
  FileJson,
  FolderOpen,
  Gamepad2,
  Layers,
  Loader2,
  Moon,
  Package,
  Sun,
  Type,
  Upload,
} from "lucide-react";
import type {
  CardAspectRatio,
  RankBoard,
  ThemeMode,
} from "@/types/rank";
import { ASPECT_RATIO_LABELS, MODE_PRESETS } from "@/lib/presets";
import { cn } from "@/lib/utils";

const RATIOS: CardAspectRatio[] = ["2:3", "16:9", "3:4", "1:1"];

interface TopToolbarProps {
  board: RankBoard;
  boardCount: number;
  theme: ThemeMode;
  isExporting: boolean;
  onOpenBoardManager: () => void;
  onChangeAspectRatio: (ratio: CardAspectRatio) => void;
  onToggleShowTitles: () => void;
  onToggleTheme: () => void;
  onExportPng: () => void;
  onExportJsonFull: () => void;
  onExportJsonTemplate: () => void;
  onImportJsonFile: (file: File) => void;
}

export function TopToolbar({
  board,
  boardCount,
  theme,
  isExporting,
  onOpenBoardManager,
  onChangeAspectRatio,
  onToggleShowTitles,
  onToggleTheme,
  onExportPng,
  onExportJsonFull,
  onExportJsonTemplate,
  onImportJsonFile,
}: TopToolbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [menuOpen]);

  const ModeIcon =
    board.mode === "movie"
      ? Clapperboard
      : board.mode === "game"
        ? Gamepad2
        : Layers;
  const modePreset = MODE_PRESETS[board.mode];

  return (
    <header
      data-export-ignore="true"
      className="sticky top-0 z-30 border-b border-border bg-canvas/85 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6 lg:flex-nowrap">
        {/* 左侧：品牌标识 + 年度榜单切换按钮 */}
        <div className="flex shrink-0 items-center gap-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-500 text-xs font-black text-white shadow-sm">
              夯
            </span>
            <div className="hidden leading-tight xl:block">
              <p className="whitespace-nowrap text-sm font-bold tracking-tight text-foreground">
                从夯到拉
              </p>
              <p className="whitespace-nowrap text-[10px] text-muted">影游排行工作台</p>
            </div>
          </div>

          <span className="hidden h-5 w-px bg-border sm:block" />

          <button
            type="button"
            onClick={onOpenBoardManager}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
          >
            <ModeIcon className="h-3.5 w-3.5 shrink-0 text-amber-500 dark:text-amber-400" />
            <span>
              {board.year} · {modePreset.shortLabel}
            </span>
            <span className="rounded bg-surface-elevated px-1.5 py-0.5 text-[10px] text-muted">
              {boardCount} 榜
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-muted" />
          </button>
        </div>

        {/* 中间：封面比例分段器 + 片名开关 */}
        <div className="flex shrink-0 items-center gap-1.5">
          <div
            role="group"
            aria-label="封面比例切换"
            className="inline-flex shrink-0 items-center rounded-lg border border-border bg-surface p-0.5"
          >
            {RATIOS.map((ratio) => (
              <button
                key={ratio}
                type="button"
                title={ASPECT_RATIO_LABELS[ratio]}
                onClick={() => onChangeAspectRatio(ratio)}
                className={cn(
                  "whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition-colors",
                  board.aspectRatio === ratio
                    ? "bg-foreground text-canvas shadow-sm"
                    : "text-muted hover:text-foreground",
                )}
              >
                <span className="hidden xl:inline">{ASPECT_RATIO_LABELS[ratio]}</span>
                <span className="xl:hidden">{ratio}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleShowTitles}
            title="显示或隐藏卡片底部片名"
            className={cn(
              "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
              board.showTitles
                ? "border-foreground/30 bg-surface-elevated text-foreground"
                : "border-border bg-surface text-muted hover:text-foreground",
            )}
          >
            <Type className="h-3.5 w-3.5" />
            片名
          </button>
        </div>

        {/* 右侧：JSON 菜单、深浅主题、导出高清图 */}
        <div className="flex shrink-0 items-center gap-1.5">
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportJsonFile(file);
                e.target.value = "";
              }
            }}
          />

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
            >
              <FolderOpen className="h-3.5 w-3.5 text-muted" />
              <span className="hidden sm:inline">备份 / 模板</span>
              <ChevronDown className="h-3 w-3 text-muted" />
            </button>

            {menuOpen ? (
              <div className="absolute right-0 top-full z-40 mt-1.5 w-52 overflow-hidden rounded-xl border border-border bg-surface p-1.5 shadow-xl shadow-black/25">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onExportJsonFull();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-foreground transition-colors hover:bg-surface-elevated"
                >
                  <FileJson className="h-3.5 w-3.5 text-sky-400" />
                  <div>
                    <p className="font-medium">导出完整备份 JSON</p>
                    <p className="text-[10px] text-muted">保留全部档位与排名</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onExportJsonTemplate();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-foreground transition-colors hover:bg-surface-elevated"
                >
                  <Package className="h-3.5 w-3.5 text-amber-400" />
                  <div>
                    <p className="font-medium">导出待排模板包 JSON</p>
                    <p className="text-[10px] text-muted">清空排名，分享给他人开排</p>
                  </div>
                </button>
                <div className="my-1 border-t border-border" />
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    importInputRef.current?.click();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-foreground transition-colors hover:bg-surface-elevated"
                >
                  <Upload className="h-3.5 w-3.5 text-emerald-400" />
                  <div>
                    <p className="font-medium">导入 JSON 备份 / 模板</p>
                    <p className="text-[10px] text-muted">自动作为新榜单载入</p>
                  </div>
                </button>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "切换到浅色模式" : "切换到暗色模式"}
            title={theme === "dark" ? "切换到浅色模式" : "切换到暗色模式"}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            disabled={isExporting}
            onClick={onExportPng}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-red-500 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-red-600 disabled:cursor-wait disabled:opacity-70"
          >
            {isExporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            导出高清图
          </button>
        </div>
      </div>
    </header>
  );
}
