"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Clapperboard,
  Download,
  FileJson,
  FolderOpen,
  Gamepad2,
  Layers,
  Loader2,
  Moon,
  MoreHorizontal,
  Package,
  Palette,
  Plus,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Undo2,
  Upload,
} from "lucide-react";
import type {
  CardAspectRatio,
  CardDensity,
  RankBoard,
  ThemeMode,
  TierLabelStyle,
} from "@/types/rank";
import {
  ASPECT_RATIO_LABELS,
  DEFAULT_TIER_STYLE,
  MODE_PRESETS,
} from "@/lib/presets";
import { cn } from "@/lib/utils";
import { FloatingMenu } from "@/components/FloatingMenu";
import { AppearancePanel } from "@/components/AppearancePanel";
import { Tooltip } from "@/components/Tooltip";

const RATIOS: CardAspectRatio[] = ["2:3", "3:4", "16:9", "1:1"];

export type SaveStatus = "idle" | "saving" | "saved" | "error" | "unavailable";

interface TopToolbarProps {
  board: RankBoard;
  boardCount: number;
  rankedCount: number;
  theme: ThemeMode;
  isExporting: boolean;
  canUndo: boolean;
  canRedo: boolean;
  isDragging: boolean;
  saveStatus: SaveStatus;
  saveError: string;
  onOpenBoardManager: () => void;
  onOpenSearch: () => void;
  onChangeAspectRatio: (ratio: CardAspectRatio) => void;
  onChangeTierStyle: (style: TierLabelStyle) => void;
  onChangeDensity: (density: CardDensity) => void;
  onToggleShowTitles: () => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClearRankedToPool: () => void;
  onExportPng: () => void;
  onOpenExportPreview: (trigger: HTMLButtonElement | null) => void;
  onResetExportPrefs: () => void;
  hasCustomExportPrefs: boolean;
  onExportJsonFull: () => void;
  onExportJsonTemplate: (trigger: HTMLButtonElement | null) => void;
  onImportJsonFile: (file: File) => void;
  onRetrySave: () => void;
  retryLabel: string;
}

export function TopToolbar({
  board,
  boardCount,
  rankedCount,
  theme,
  isExporting,
  canUndo,
  canRedo,
  isDragging,
  saveStatus,
  saveError,
  onOpenBoardManager,
  onOpenSearch,
  onChangeAspectRatio,
  onChangeTierStyle,
  onChangeDensity,
  onToggleShowTitles,
  onChangeTheme,
  onUndo,
  onRedo,
  onClearRankedToPool,
  onExportPng,
  onOpenExportPreview,
  onResetExportPrefs,
  hasCustomExportPrefs,
  onExportJsonFull,
  onExportJsonTemplate,
  onImportJsonFile,
  onRetrySave,
  retryLabel,
}: TopToolbarProps) {
  const [backupOpen, setBackupOpen] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const backupBtnRef = useRef<HTMLButtonElement>(null);
  const appearanceBtnRef = useRef<HTMLButtonElement>(null);
  const exportMenuBtnRef = useRef<HTMLButtonElement>(null);
  const moreBtnRef = useRef<HTMLButtonElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const ModeIcon =
    board.mode === "movie"
      ? Clapperboard
      : board.mode === "game"
        ? Gamepad2
        : Layers;
  const modePreset = MODE_PRESETS[board.mode];

  const renderSaveIndicator = () => {
    if (saveStatus === "saving") {
      return (
        <span
          role="status"
          title="正在自动保存至当前浏览器 IndexedDB"
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] text-muted"
        >
          <Loader2 className="h-3 w-3 animate-spin" />
          <span className="sr-only xl:not-sr-only">保存中</span>
        </span>
      );
    }
    if (saveStatus === "saved") {
      return (
        <span
          role="status"
          title="所有更改已保存至当前浏览器（IndexedDB）"
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] text-muted/75 transition-opacity"
        >
          <Check className="h-3 w-3 text-emerald-500" />
          <span className="sr-only xl:not-sr-only">已保存</span>
        </span>
      );
    }
    if (saveStatus === "error" || saveStatus === "unavailable") {
      return (
        <button
          type="button"
          onClick={onRetrySave}
          title={saveError || "保存失败，点击重试"}
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-red-500/15 px-2 py-1 text-[11px] font-medium text-red-500 hover:bg-red-500/25"
        >
          <AlertCircle className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">未保存</span>
        </button>
      );
    }
    return null;
  };

  return (
    <>
      <header
        data-export-ignore="true"
        className="sticky top-0 z-30 border-b border-border bg-canvas/90 backdrop-blur-md"
      >
        <div className="mx-auto flex h-[54px] max-w-[1440px] items-center justify-between gap-2 px-3 max-[359px]:gap-1 max-[359px]:px-2 sm:h-[58px] sm:px-5">
          {/* 左侧：品牌标识 + 榜单切换 */}
          <div className="flex min-w-0 items-center gap-2 max-[359px]:gap-1 sm:gap-2.5 md:shrink-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-500 text-xs font-black text-white shadow-sm">
              夯
            </span>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.focus({ preventScroll: true });
                onOpenBoardManager();
              }}
              aria-label="管理或切换年度榜单"
              className="inline-flex min-w-0 max-w-[180px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated max-[359px]:px-1.5 sm:max-w-none"
            >
              <ModeIcon className="h-3.5 w-3.5 shrink-0 text-amber-500 dark:text-amber-400" />
              <span className="truncate">
                {board.year} · {modePreset.shortLabel}
              </span>
              <span className="hidden rounded bg-surface-elevated px-1.5 py-0.5 text-[10px] text-muted sm:inline">
                {boardCount}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted" />
            </button>
          </div>

          {/* 中间（桌面端）：添加作品 + 比例 + 外观 */}
          <div className="hidden min-w-0 items-center gap-2 md:flex">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.focus({ preventScroll: true });
                onOpenSearch();
              }}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-600 transition-colors hover:bg-amber-500/20 dark:text-amber-300"
            >
              <Plus className="h-3.5 w-3.5" />
              添加作品
            </button>

            <div
              role="group"
              aria-label="封面比例切换"
              className="hidden items-center rounded-lg border border-border bg-surface p-0.5 lg:inline-flex"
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
                  {ratio}
                </button>
              ))}
            </div>

            <Tooltip label="外观与艺术字设置">
              <button
                ref={appearanceBtnRef}
                type="button"
                aria-expanded={appearanceOpen}
                onClick={() => {
                  setBackupOpen(false);
                  setExportMenuOpen(false);
                  setAppearanceOpen((v) => !v);
                }}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors",
                  appearanceOpen
                    ? "border-foreground/30 bg-surface-elevated text-foreground"
                    : "border-border bg-surface text-foreground hover:bg-surface-elevated",
                )}
              >
                <Palette className="h-3.5 w-3.5 text-muted" />
                外观
              </button>
            </Tooltip>
          </div>

          {/* 右侧：操作与导出 */}
          <div className="flex shrink-0 items-center gap-1.5 max-[359px]:gap-1">
            {renderSaveIndicator()}

            <Tooltip label="将已排作品全部退回待排池（可 Ctrl+Z 撤销）">
              <button
                type="button"
                aria-label="全部退回待排池"
                disabled={rankedCount === 0 || isDragging}
                onClick={onClearRankedToPool}
                className="hidden h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-muted transition-colors enabled:hover:bg-surface-elevated enabled:hover:text-foreground disabled:opacity-35 md:inline-flex"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">全部退回待排池</span>
              </button>
            </Tooltip>

            <div className="hidden items-center rounded-lg border border-border bg-surface p-0.5 md:inline-flex">
              <Tooltip label="撤销 (Ctrl+Z)">
                <button
                  type="button"
                  aria-label="撤销"
                  disabled={!canUndo || isDragging}
                  onClick={onUndo}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-foreground transition-colors enabled:hover:bg-surface-elevated disabled:opacity-30"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
              </Tooltip>
              <Tooltip label="重做 (Ctrl+Y)">
                <button
                  type="button"
                  aria-label="重做"
                  disabled={!canRedo || isDragging}
                  onClick={onRedo}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-foreground transition-colors enabled:hover:bg-surface-elevated disabled:opacity-30"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>
              </Tooltip>
            </div>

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

            <Tooltip label="备份 JSON 与分享模板包">
              <button
                ref={backupBtnRef}
                type="button"
                aria-label="备份与模板"
                aria-expanded={backupOpen}
                onClick={() => {
                  setAppearanceOpen(false);
                  setExportMenuOpen(false);
                  setBackupOpen((v) => !v);
                }}
                className="hidden h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated md:inline-flex"
              >
                <FolderOpen className="h-3.5 w-3.5 text-muted" />
                <span className="hidden lg:inline">备份 / 模板</span>
                <ChevronDown className="h-3 w-3 text-muted" />
              </button>
            </Tooltip>

            {/* 桌面端分段式导出主按钮：左键一键导出，右键打开预览与排版菜单 */}
            <div className="hidden shrink-0 items-stretch overflow-hidden rounded-lg bg-red-500 shadow-sm sm:inline-flex">
              <button
                type="button"
                disabled={isExporting}
                onClick={onExportPng}
                className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap px-3 text-xs font-semibold text-white transition-colors hover:bg-red-600 disabled:cursor-wait disabled:opacity-70"
              >
                {isExporting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                导出高清图
              </button>
              <span aria-hidden="true" className="my-1.5 w-px bg-white/25" />
              <Tooltip label="导出预览与排版设置">
                <button
                  ref={exportMenuBtnRef}
                  type="button"
                  aria-label="导出预览与设置"
                  aria-expanded={exportMenuOpen}
                  disabled={isExporting}
                  onClick={() => {
                    setAppearanceOpen(false);
                    setBackupOpen(false);
                    setExportMenuOpen((v) => !v);
                  }}
                  className="inline-flex h-8 w-7 items-center justify-center text-white transition-colors hover:bg-red-600 disabled:opacity-70"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </Tooltip>
            </div>

            {/* 移动端一键导出按钮 */}
            <button
              type="button"
              disabled={isExporting}
              onClick={onExportPng}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-red-500 px-3 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-red-600 disabled:cursor-wait disabled:opacity-70 sm:hidden"
            >
              {isExporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              导出
            </button>

            {/* 移动端更多菜单按钮 */}
            <button
              ref={moreBtnRef}
              type="button"
              aria-label="更多操作"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((v) => !v)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-foreground transition-colors hover:bg-surface-elevated md:hidden"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 保存失败/不可用时持续可见提醒条 */}
        {saveStatus === "error" || saveStatus === "unavailable" ? (
          <div
            role="alert"
            className="border-t border-red-500/30 bg-red-500/10 px-4 py-2 text-xs text-red-700 dark:text-red-200"
          >
            <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-500" />
                <span className="break-words">
                  {saveError || "浏览器本地存储异常，请先导出 JSON 备份以免丢失数据。"}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={onRetrySave}
                  className="rounded-md border border-red-500/40 bg-red-500/15 px-2.5 py-1 font-medium hover:bg-red-500/25"
                >
                  {retryLabel}
                </button>
                <button
                  type="button"
                  onClick={onExportJsonFull}
                  className="rounded-md bg-foreground px-2.5 py-1 font-semibold text-canvas hover:opacity-90"
                >
                  导出 JSON 备份
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </header>

      {/* 备份 / 模板 Portal 菜单 */}
      <FloatingMenu
        open={backupOpen}
        anchorRef={backupBtnRef}
        onClose={() => setBackupOpen(false)}
        title="备份与模板分享"
        ariaLabel="备份与模板菜单"
        align="right"
        widthClass="w-56"
      >
        <div className="p-1.5">
          <button
            type="button"
            onClick={() => {
              setBackupOpen(false);
              onExportJsonFull();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-left text-xs text-foreground transition-colors hover:bg-surface-elevated"
          >
            <FileJson className="h-4 w-4 shrink-0 text-sky-400" />
            <div>
              <p className="font-medium">导出完整备份 JSON</p>
              <p className="text-[11px] text-muted">保留全部排名、备注与副标题</p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => {
              setBackupOpen(false);
              onExportJsonTemplate(backupBtnRef.current);
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-left text-xs text-foreground transition-colors hover:bg-surface-elevated"
          >
            <Package className="h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="font-medium">导出待排模板包 JSON</p>
              <p className="text-[11px] text-muted">可移除备注与打乱顺序分享</p>
            </div>
          </button>
          <div className="my-1 border-t border-border" />
          <button
            type="button"
            onClick={() => {
              setBackupOpen(false);
              importInputRef.current?.click();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-left text-xs text-foreground transition-colors hover:bg-surface-elevated"
          >
            <Upload className="h-4 w-4 shrink-0 text-emerald-400" />
            <div>
              <p className="font-medium">导入 JSON 备份 / 模板</p>
              <p className="text-[11px] text-muted">自动作为新榜单载入</p>
            </div>
          </button>
        </div>
      </FloatingMenu>

      {/* 导出选项 Portal 菜单 */}
      <FloatingMenu
        open={exportMenuOpen}
        anchorRef={exportMenuBtnRef}
        onClose={() => setExportMenuOpen(false)}
        title="导出选项"
        ariaLabel="导出选项菜单"
        align="right"
        widthClass="w-56"
      >
        <div className="p-1.5">
          <button
            type="button"
            onClick={() => {
              setExportMenuOpen(false);
              onOpenExportPreview(exportMenuBtnRef.current);
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-left text-xs text-foreground transition-colors hover:bg-surface-elevated"
          >
            <SlidersHorizontal className="h-4 w-4 shrink-0 text-amber-500" />
            <div>
              <p className="font-medium">导出预览与排版设置…</p>
              <p className="text-[11px] text-muted">自动适配 / 标准 / 紧凑 / 1x–3x</p>
            </div>
          </button>
          <button
            type="button"
            disabled={!hasCustomExportPrefs}
            onClick={() => {
              setExportMenuOpen(false);
              onResetExportPrefs();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-foreground transition-colors enabled:hover:bg-surface-elevated disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0 text-muted" />
            <span>恢复默认导出设置</span>
          </button>
        </div>
      </FloatingMenu>

      {/* 外观设置 Portal 面板 */}
      <FloatingMenu
        open={appearanceOpen}
        anchorRef={appearanceBtnRef}
        onClose={() => setAppearanceOpen(false)}
        title="外观设置"
        ariaLabel="外观设置"
        align="auto"
        widthClass="w-[290px]"
      >
        <AppearancePanel
          tierStyle={board.tierStyle ?? DEFAULT_TIER_STYLE}
          aspectRatio={board.aspectRatio}
          density={board.cardDensity ?? "compact"}
          showTitles={board.showTitles}
          theme={theme}
          onChangeTierStyle={onChangeTierStyle}
          onChangeAspectRatio={onChangeAspectRatio}
          onChangeDensity={onChangeDensity}
          onToggleShowTitles={onToggleShowTitles}
          onChangeTheme={onChangeTheme}
        />
      </FloatingMenu>

      {/* 移动端「更多操作」底部抽屉 */}
      <FloatingMenu
        open={moreOpen}
        anchorRef={moreBtnRef}
        onClose={() => setMoreOpen(false)}
        title="更多操作"
        ariaLabel="更多操作"
        align="right"
        widthClass="w-64"
      >
        <div className="space-y-1.5 pb-1">
          {saveStatus === "saved" || saveStatus === "saving" ? (
            <p className="px-1 text-[11px] text-muted">
              {saveStatus === "saved" ? "已保存至当前浏览器" : "正在保存至当前浏览器…"}
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!canUndo || isDragging}
              onClick={() => {
                onUndo();
                setMoreOpen(false);
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-elevated py-2.5 text-xs font-medium text-foreground disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
              撤销
            </button>
            <button
              type="button"
              disabled={!canRedo || isDragging}
              onClick={() => {
                onRedo();
                setMoreOpen(false);
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-elevated py-2.5 text-xs font-medium text-foreground disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
              重做
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              onOpenExportPreview(moreBtnRef.current);
            }}
            className="flex w-full items-center gap-2.5 rounded-xl border border-border bg-canvas/50 px-3 py-2.5 text-left text-xs font-medium text-foreground"
          >
            <SlidersHorizontal className="h-4 w-4 text-amber-500" />
            <span>导出预览与排版设置</span>
          </button>

          <button
            type="button"
            disabled={rankedCount === 0 || isDragging}
            onClick={() => {
              onClearRankedToPool();
              setMoreOpen(false);
            }}
            className="flex w-full items-center gap-2.5 rounded-xl border border-border bg-canvas/50 px-3 py-2.5 text-left text-xs font-medium text-foreground disabled:opacity-35"
          >
            <RotateCcw className="h-4 w-4 text-muted" />
            <span>全部退回待排池</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onChangeTheme(theme === "dark" ? "light" : "dark");
              setMoreOpen(false);
            }}
            className="flex w-full items-center gap-2.5 rounded-xl border border-border bg-canvas/50 px-3 py-2.5 text-left text-xs font-medium text-foreground"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-sky-400" />
            )}
            <span>{theme === "dark" ? "切换到浅色极简" : "切换到暗色画廊"}</span>
          </button>

          <div className="my-1 border-t border-border pt-1.5">
            <p className="mb-1.5 px-1 text-[11px] font-semibold text-muted">
              备份与分享
            </p>
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                onExportJsonFull();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs text-foreground hover:bg-surface-elevated"
            >
              <FileJson className="h-4 w-4 text-sky-400" />
              导出完整备份 JSON
            </button>
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                onExportJsonTemplate(moreBtnRef.current);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs text-foreground hover:bg-surface-elevated"
            >
              <Package className="h-4 w-4 text-amber-400" />
              导出待排模板包 JSON
            </button>
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                importInputRef.current?.click();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs text-foreground hover:bg-surface-elevated"
            >
              <Upload className="h-4 w-4 text-emerald-400" />
              导入 JSON 备份 / 模板
            </button>
          </div>
        </div>
      </FloatingMenu>
    </>
  );
}
