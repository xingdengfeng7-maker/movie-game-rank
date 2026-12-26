"use client";

import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  Download,
  Loader2,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import type { RankBoard, ThemeMode } from "@/types/rank";
import {
  type ExportConfig,
  type ExportLayoutMode,
  type ExportScale,
} from "@/types/export";
import { computeExportLayout, resolveSafeExportScale } from "@/lib/export-layout";
import { isDefaultExportConfig } from "@/lib/export-prefs";
import { cn } from "@/lib/utils";
import { ExportBoard } from "@/components/ExportBoard";

interface ExportPreviewModalProps {
  board: RankBoard;
  theme: ThemeMode;
  config: ExportConfig;
  isExporting: boolean;
  exportError: string;
  onChangeConfig: (next: ExportConfig) => void;
  onResetConfig: () => void;
  onDownload: () => void;
  onClose: () => void;
}

const LAYOUT_OPTIONS: { id: ExportLayoutMode; label: string; desc: string }[] = [
  { id: "auto", label: "自动适配", desc: "按作品数与比例收窄留白" },
  { id: "standard", label: "标准宽版", desc: "1200px 桌面分享画幅" },
  { id: "compact", label: "紧凑分享", desc: "高密度低留白适合手机" },
];

const SCALE_OPTIONS: { value: ExportScale; label: string; hint: string }[] = [
  { value: 1, label: "1x", hint: "标准" },
  { value: 2, label: "2x", hint: "高清" },
  { value: 3, label: "3x", hint: "超清" },
];

export function ExportPreviewModal({
  board,
  theme,
  config,
  isExporting,
  exportError,
  onChangeConfig,
  onResetConfig,
  onDownload,
  onClose,
}: ExportPreviewModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState<{ width: number; height: number } | null>(null);
  const [viewportW, setViewportW] = useState(640);
  const [zoomMode, setZoomMode] = useState<"fit" | number>("fit");

  const layout = useMemo(() => computeExportLayout(board, config), [board, config]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    const previousOverflow = document.documentElement.style.overflowY;
    document.documentElement.style.overflowY = "hidden";
    dialog.querySelector("button")?.focus({ preventScroll: true });
    return () => {
      document.documentElement.style.overflowY = previousOverflow;
    };
  }, []);

  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.isComposing) {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const dialog = dialogRef.current!;
      const controls = dialog.querySelectorAll<HTMLElement>("button:enabled, input:enabled");
      const first = controls[0];
      const last = controls[controls.length - 1];
      const active = document.activeElement;
      if (!dialog.contains(active) || active === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  useLayoutEffect(() => {
    const boardEl = boardRef.current;
    const vpEl = viewportRef.current;
    if (!boardEl || !vpEl) return;

    const update = () => {
      setViewportW(Math.max(240, vpEl.clientWidth - 28));
      const h = boardEl.scrollHeight || boardEl.getBoundingClientRect().height;
      const w = boardEl.scrollWidth || boardEl.getBoundingClientRect().width;
      if (w > 0 && h > 0) {
        setMeasured({ width: Math.round(w), height: Math.round(h) });
      }
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(boardEl);
    observer.observe(vpEl);
    return () => observer.disconnect();
  }, [config, board, theme]);

  const actualW = measured?.width ?? layout.logicalWidth;
  const actualH = measured?.height ?? layout.estimatedHeight;
  const safeScale = resolveSafeExportScale(actualW, actualH, config.scale);

  const fitRatio = Math.min(1, viewportW / Math.max(1, actualW));
  const previewScale = zoomMode === "fit" ? fitRatio : zoomMode;
  const minZoom = Math.min(0.25, fitRatio);
  const scaledW = Math.round(actualW * previewScale);
  const scaledH = Math.round(actualH * previewScale);

  const effectiveShowTitles = config.showTitles ?? board.showTitles;
  const patch = (partial: Partial<ExportConfig>) => onChangeConfig({ ...config, ...partial });

  const toggles: {
    key: keyof Pick<
      ExportConfig,
      "showEmptyTiers" | "showStats" | "showSubtitle" | "showFooterBrand" | "showSortHint" | "showNoteBadge"
    >;
    label: string;
  }[] = [
    { key: "showEmptyTiers", label: "保留空档位" },
    { key: "showStats", label: "榜单统计与进度" },
    { key: "showSubtitle", label: "副标题" },
    { key: "showFooterBrand", label: "底部署名" },
    { key: "showSortHint", label: "排序说明" },
    { key: "showNoteBadge", label: "备注图标" },
  ];

  const isDefault = isDefaultExportConfig(config);

  const canDownload = !layout.isEmptyResult && !safeScale.exceedsEvenAt1x && !isExporting;

  return createPortal(
    <div
      data-export-ignore="true"
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/70 p-0 backdrop-blur-sm md:items-center md:p-5 animate-fade-in"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="导出预览"
        onClick={(e) => e.stopPropagation()}
        className="flex h-[100dvh] w-full flex-col overflow-hidden bg-surface shadow-2xl md:h-[min(88dvh,780px)] md:max-w-5xl md:rounded-2xl md:border md:border-border animate-modal-in"
      >
        {/* 顶栏 */}
        <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3 md:px-5">
          <div>
            <h2 className="text-[15px] font-bold text-foreground md:text-base">导出预览与排版</h2>
            <p className="text-[11px] text-muted">
              <span className="max-[350px]:hidden">独立净版排版 · </span>仅影响导出图片，不改动当前榜单数据
            </p>
          </div>
          <button
            type="button"
            aria-label="关闭导出预览"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 主体：桌面左右分栏，移动上下排列 */}
        <div className="export-preview-body flex min-h-0 flex-1 flex-col md:flex-row">
          {/* 预览画布区 */}
          <div className="export-preview-canvas flex h-[42dvh] min-h-[210px] shrink-0 flex-col border-b border-border bg-canvas/80 md:h-auto md:min-w-0 md:flex-1 md:border-b-0 md:border-r">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/60 bg-surface/60 px-3 py-1.5 text-[11px] text-muted">
              <span>实时预览<span className="inline-block">（逻辑宽 {actualW}px）</span></span>
              <div className="flex shrink-0 items-center gap-1 whitespace-nowrap">
                <button
                  type="button"
                  aria-label="缩小预览"
                  disabled={previewScale <= minZoom}
                  onClick={() => setZoomMode(Math.max(minZoom, previewScale - 0.15))}
                  className="flex h-6 w-6 items-center justify-center rounded border border-border bg-surface text-foreground hover:bg-surface-elevated"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-11 text-center font-mono text-foreground">
                  {Math.round(previewScale * 100)}%
                </span>
                <button
                  type="button"
                  aria-label="放大预览"
                  disabled={previewScale >= 1.25}
                  onClick={() => setZoomMode(Math.min(1.25, previewScale + 0.15))}
                  className="flex h-6 w-6 items-center justify-center rounded border border-border bg-surface text-foreground hover:bg-surface-elevated"
                >
                  <Plus className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomMode("fit")}
                  className={cn(
                    "ml-1 inline-flex h-6 items-center gap-1 rounded border px-1.5 font-medium transition-colors",
                    zoomMode === "fit"
                      ? "border-amber-400/70 bg-amber-400/10 text-foreground"
                      : "border-border bg-surface text-muted hover:text-foreground",
                  )}
                >
                  <Maximize2 className="h-3 w-3" />
                  适应
                </button>
              </div>
            </div>

            <div
              ref={viewportRef}
              className="min-h-0 flex-1 overflow-auto p-3.5"
            >
              {layout.isEmptyResult ? (
                <div className="flex h-full min-h-[160px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface/60 px-6 text-center">
                  <AlertTriangle className="h-6 w-6 text-amber-500" />
                  <p className="text-sm font-semibold text-foreground">当前没有可导出的档位</p>
                  <p className="text-xs text-muted">
                    所有档位均为空，请开启「保留空档位」或先将作品放入档位。
                  </p>
                </div>
              ) : (
                <div
                  className="mx-auto overflow-hidden rounded-lg shadow-lg"
                  style={{ width: scaledW, height: scaledH }}
                >
                  <div
                    style={{
                      width: actualW,
                      transform: `scale(${previewScale})`,
                      transformOrigin: "top left",
                    }}
                  >
                    <ExportBoard
                      board={board}
                      config={config}
                      theme={theme}
                      boardRef={boardRef}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 右侧/下部 设置区 */}
          <div className="export-preview-settings min-h-0 flex-1 overflow-y-auto p-4 md:w-[272px] md:flex-none md:shrink-0 md:p-4">
            <fieldset disabled={isExporting} className="min-w-0 space-y-4">
              {/* 排版方式 */}
              <section>
                <p className="mb-2 text-xs font-semibold text-foreground">排版方式</p>
                <div className="space-y-1.5">
                  {LAYOUT_OPTIONS.map((opt) => {
                    const active = config.layout === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => patch({ layout: opt.id })}
                        className={cn(
                          "flex w-full items-start gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors",
                          active
                            ? "border-amber-400/75 bg-amber-400/10"
                            : "border-border bg-canvas/40 hover:bg-surface-elevated",
                        )}
                      >
                        <span
                          className={cn(
                            "mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border",
                            active ? "border-amber-500" : "border-muted/60",
                          )}
                        >
                          {active ? <span className="h-2 w-2 rounded-full bg-amber-500" /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold text-foreground">
                            {opt.label}
                          </span>
                          <span className="block text-[11px] text-muted">{opt.desc}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 导出清晰度 */}
              <section className="border-t border-border pt-3.5">
                <p className="mb-2 text-xs font-semibold text-foreground">导出清晰度</p>
                <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-border bg-canvas p-0.5">
                  {SCALE_OPTIONS.map((opt) => {
                    const active = config.scale === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => patch({ scale: opt.value })}
                        className={cn(
                          "rounded-md py-1.5 text-center transition-colors",
                          active
                            ? "bg-foreground text-canvas shadow-sm"
                            : "text-muted hover:text-foreground",
                        )}
                      >
                        <span className="block text-xs font-bold leading-none">{opt.label}</span>
                        <span className="mt-0.5 block text-[10px] leading-none opacity-80">
                          {opt.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {!layout.isEmptyResult && safeScale.warning ? (
                  <p className={cn(
                    "mt-2 flex items-start gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] leading-snug",
                    safeScale.exceedsEvenAt1x
                      ? "border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-200"
                      : "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-200",
                  )}>
                    <AlertTriangle className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", safeScale.exceedsEvenAt1x ? "text-red-500" : "text-amber-500")} />
                    <span>{safeScale.warning}</span>
                  </p>
                ) : null}
              </section>

              {/* 内容显示 */}
              <section className="border-t border-border pt-3.5">
                <p className="mb-2 text-xs font-semibold text-foreground">内容显示</p>
                <div className="space-y-1.5">
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-surface-elevated">
                    <span className="text-foreground">作品名称</span>
                    <input
                      type="checkbox"
                      checked={effectiveShowTitles}
                      onChange={(e) => patch({ showTitles: e.target.checked })}
                      className="h-4 w-4 rounded accent-amber-500"
                    />
                  </label>
                  {toggles.map((item) => (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-surface-elevated"
                    >
                      <span className="text-foreground">{item.label}</span>
                      <input
                        type="checkbox"
                        checked={config[item.key]}
                        onChange={(e) => patch({ [item.key]: e.target.checked })}
                        className="h-4 w-4 rounded accent-amber-500"
                      />
                    </label>
                  ))}
                </div>
              </section>

              {exportError ? (
                <p
                  role="alert"
                  className="rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs leading-snug text-red-700 dark:text-red-200"
                >
                  {exportError}
                </p>
              ) : null}
            </fieldset>
          </div>
        </div>

        {/* 底部操作栏 */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-4 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] md:px-5 md:py-3">
          <div className="min-w-0 text-xs text-muted">
            {layout.isEmptyResult ? (
              <span>无导出内容</span>
            ) : safeScale.exceedsEvenAt1x ? (
              <span className="text-red-600 dark:text-red-300">尺寸超限，无法下载</span>
            ) : (
              <span>
                预计尺寸{" "}
                <strong data-testid="export-dimensions" className="font-mono text-foreground">
                  {safeScale.pixelWidth} × {safeScale.pixelHeight} px
                </strong>
                {safeScale.downgraded ? (
                  <span className="ml-1.5 text-amber-600 dark:text-amber-300">
                    （实际 {safeScale.effectiveScale}x）
                  </span>
                ) : null}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isDefault || isExporting}
              onClick={onResetConfig}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-border px-3 text-xs font-medium text-muted transition-colors enabled:hover:bg-surface-elevated enabled:hover:text-foreground disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              恢复默认
            </button>
            <button
              type="button"
              disabled={!canDownload}
              onClick={onDownload}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-500 px-4 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isExporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {isExporting ? "正在生成…" : "下载 PNG"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
