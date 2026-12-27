"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy } from "@dnd-kit/sortable";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ImagePlus,
  Pin,
  PinOff,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import type { CardAspectRatio, CardDensity, RankItem } from "@/types/rank";
import { cn } from "@/lib/utils";
import { SortableWorkCard } from "@/components/WorkCard";
import { Tooltip } from "@/components/Tooltip";

interface UnrankedPoolProps {
  poolRef: React.RefObject<HTMLElement | null>;
  items: RankItem[];
  aspectRatio: CardAspectRatio;
  density?: CardDensity;
  showTitle: boolean;
  pinned: boolean;
  collapsed: boolean;
  mobileOpen: boolean;
  onTogglePinned: () => void;
  onToggleCollapsed: () => void;
  onCloseMobile: () => void;
  onSearch: () => void;
  onUploadFiles: (files: FileList | File[]) => void;
  onCreateManualCard: (title: string) => void;
  onLoadDemoCards: () => void;
  onClearPool: () => void;
  onEditItem: (item: RankItem) => void;
  onReturnToPool: (itemId: string) => void;
  onRemoveItem: (itemId: string) => void;
}

export function UnrankedPool({
  poolRef,
  items,
  aspectRatio,
  density = "compact",
  showTitle,
  pinned,
  collapsed,
  mobileOpen,
  onTogglePinned,
  onToggleCollapsed,
  onCloseMobile,
  onSearch,
  onUploadFiles,
  onCreateManualCard,
  onLoadDemoCards,
  onClearPool,
  onEditItem,
  onReturnToPool,
  onRemoveItem,
}: UnrankedPoolProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [isFileDragging, setIsFileDragging] = useState(false);
  const [quickTitleOpen, setQuickTitleOpen] = useState(false);
  const [quickTitle, setQuickTitle] = useState("");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const { setNodeRef, isOver } = useDroppable({
    id: "unranked",
    data: {
      type: "container",
      containerId: "unranked",
    },
  });

  const setTrayRefs = useCallback(
    (node: HTMLDivElement | null) => {
      scrollContainerRef.current = node;
      setNodeRef(node);
    },
    [setNodeRef],
  );

  const isDockedDesktop = pinned && !mobileOpen;

  const updateScrollState = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el || !isDockedDesktop || collapsed) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, [isDockedDesktop, collapsed]);

  useEffect(() => {
    updateScrollState();
    const el = scrollContainerRef.current;
    if (!el || !isDockedDesktop || collapsed) return;
    const ro = new ResizeObserver(updateScrollState);
    ro.observe(el);
    window.addEventListener("resize", updateScrollState);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateScrollState);
    };
  }, [items.length, aspectRatio, isDockedDesktop, collapsed, updateScrollState]);

  const scrollTrayBy = (delta: number) => {
    scrollContainerRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  };

  const handleFileDragOver = (e: React.DragEvent<HTMLElement>) => {
    if (e.dataTransfer.types.includes("Files")) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      setIsFileDragging(true);
    }
  };

  const handleFileDragLeave = (e: React.DragEvent<HTMLElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsFileDragging(false);
  };

  const handleFileDrop = (e: React.DragEvent<HTMLElement>) => {
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      e.preventDefault();
      setIsFileDragging(false);
      onUploadFiles(e.dataTransfer.files);
    }
  };

  const submitQuickTitle = () => {
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    onCreateManualCard(trimmed);
    setQuickTitle("");
    setQuickTitleOpen(false);
  };

  const useDockThumb = pinned && !mobileOpen;

  return (
    <section
      ref={poolRef}
      aria-label="待排作品池"
      data-export-ignore="true"
      data-pool-pinned={pinned ? "true" : "false"}
      data-pool-collapsed={collapsed ? "true" : "false"}
      onDragOver={handleFileDragOver}
      onDragLeave={handleFileDragLeave}
      onDrop={handleFileDrop}
      className={cn(
        "transition-colors duration-200",
        // 移动端：作为受控底部抽屉
        mobileOpen
          ? "fixed inset-x-0 bottom-0 z-40 max-h-[76dvh] rounded-t-2xl border-t border-border bg-surface shadow-[0_-8px_30px_rgba(0,0,0,0.28)] md:inset-x-auto md:bottom-auto md:max-h-none md:rounded-none md:shadow-none"
          : "hidden md:block",
        // 桌面端：浅色纯白不透明、暗色接近不透明深灰，彻底消除后方档位透色
        pinned
          ? "md:fixed md:inset-x-0 md:bottom-0 md:z-30 md:border-t md:border-border md:bg-surface md:shadow-[0_-4px_16px_rgba(15,23,42,0.06)] dark:md:bg-surface/[0.97] dark:md:shadow-[0_-8px_24px_rgba(0,0,0,0.34)] dark:md:backdrop-blur-md"
          : "md:mt-5 md:rounded-2xl md:border md:border-border md:bg-surface md:shadow-sm",
        isFileDragging && "border-amber-400 ring-2 ring-amber-400/50",
        isOver && "border-amber-400/70",
      )}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onUploadFiles(e.target.files);
            e.target.value = "";
          }
        }}
      />

      <div
        className={cn(
          "mx-auto max-w-[1440px] px-3.5 sm:px-5",
          mobileOpen
            ? "pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
            : collapsed && pinned
              ? "py-2"
              : pinned
                ? "py-2"
                : "py-3",
        )}
      >
        {/* 移动端抽屉顶栏：标题左侧、关闭按钮固定右上角，绝不与删除混排 */}
        <div className="flex items-center justify-between gap-2 md:hidden">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-foreground">待排作品</h2>
            <span
              data-testid="pool-counter-mobile"
              className="rounded-full bg-surface-elevated px-2 py-0.5 text-[11px] font-semibold text-muted"
            >
              {items.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="关闭待排池"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-elevated text-foreground hover:bg-border/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 移动端操作行：主操作一行，次要/危险操作独立分组 */}
        <div className="mt-2.5 flex flex-col gap-2 md:hidden">
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.focus({ preventScroll: true });
                onSearch();
              }}
              className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2 text-xs font-medium text-amber-600 dark:text-amber-300"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              在线搜索
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-foreground px-2 text-xs font-semibold text-canvas"
            >
              <ImagePlus className="h-3.5 w-3.5 shrink-0" />
              批量传图
            </button>
            <button
              type="button"
              onClick={() => setQuickTitleOpen((v) => !v)}
              className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-border bg-surface-elevated px-2 text-xs font-medium text-foreground"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              手动建卡
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onLoadDemoCards}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-2.5 text-[11px] font-medium text-muted hover:text-foreground"
            >
              <Sparkles className="h-3 w-3" />
              载入示例
            </button>
            {items.length > 0 ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen((v) => !v)}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-500/25 bg-red-500/[0.06] px-2.5 text-[11px] font-medium text-red-500"
              >
                <Trash2 className="h-3 w-3" />
                删除待排作品 ({items.length})
              </button>
            ) : null}
          </div>
        </div>

        {/* 桌面端单行头部操作栏 */}
        <div className="hidden items-center justify-between gap-2 md:flex">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="whitespace-nowrap text-[13px] font-bold text-foreground">待排作品</h2>
            <span
              data-testid="pool-counter"
              className="rounded-full bg-surface-elevated px-2 py-0.5 text-[11px] font-semibold text-muted"
            >
              {items.length}
            </span>
            {!collapsed ? (
              <span className="hidden truncate text-[11px] text-muted/85 lg:inline">
                拖入多图或 Ctrl+V 粘贴
              </span>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.focus({ preventScroll: true });
                onSearch();
              }}
              className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 text-xs font-medium text-amber-600 transition-colors hover:bg-amber-500/20 dark:text-amber-300"
            >
              <Search className="h-3 w-3" />
              在线搜索
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg bg-foreground px-2.5 text-xs font-semibold text-canvas transition-opacity hover:opacity-90"
            >
              <ImagePlus className="h-3 w-3" />
              批量传图
            </button>

            <button
              type="button"
              onClick={() => {
                if (collapsed && pinned) onToggleCollapsed();
                setQuickTitleOpen((v) => !v);
              }}
              className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-surface-elevated px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-border/60"
            >
              <Plus className="h-3 w-3" />
              手动建卡
            </button>

            {!collapsed ? (
              <>
                <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-border/80" />
                <button
                  type="button"
                  onClick={onLoadDemoCards}
                  className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border border-border px-2 text-xs font-medium text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
                >
                  <Sparkles className="h-3 w-3" />
                  载入示例
                </button>

                {items.length > 0 ? (
                  <Tooltip label="永久删除待排池中的全部作品（可撤销）">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOpen((v) => !v)}
                      className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg px-2 text-xs font-medium text-muted transition-colors hover:bg-red-500/10 hover:text-red-500"
                    >
                      <Trash2 className="h-3 w-3" />
                      删除待排作品
                    </button>
                  </Tooltip>
                ) : null}
              </>
            ) : null}

            <div className="flex items-center gap-1 border-l border-border/80 pl-1.5">
              <Tooltip label={pinned ? "取消固定（移回榜单下方）" : "固定在屏幕底部"}>
                <button
                  type="button"
                  onClick={onTogglePinned}
                  aria-label={pinned ? "取消固定待排池" : "固定待排池"}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
                >
                  {pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                </button>
              </Tooltip>
              {pinned ? (
                <Tooltip label={collapsed ? "展开待排作品池" : "收起待排作品池"}>
                  <button
                    type="button"
                    onClick={onToggleCollapsed}
                    aria-label={collapsed ? "展开待排池" : "收起待排池"}
                    className="inline-flex h-7 items-center gap-0.5 whitespace-nowrap rounded-lg border border-border bg-surface-elevated px-2 text-xs font-medium text-foreground transition-colors hover:bg-border/60"
                  >
                    {collapsed ? (
                      <>
                        <ChevronUp className="h-3.5 w-3.5" />
                        展开
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-3.5 w-3.5" />
                        收起
                      </>
                    )}
                  </button>
                </Tooltip>
              ) : null}
            </div>
          </div>
        </div>

        {/* 删除待排作品二次确认条 */}
        {confirmDeleteOpen && items.length > 0 ? (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs">
            <span className="text-red-700 dark:text-red-200">
              确认删除待排池中的 <strong>{items.length}</strong> 项作品？（已排档位不受影响，误删可按 Ctrl+Z 撤销）
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="rounded-md border border-border bg-surface px-2.5 py-1 font-medium text-foreground"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  onClearPool();
                }}
                className="rounded-md bg-red-500 px-2.5 py-1 font-semibold text-white hover:bg-red-600"
              >
                确认删除 {items.length} 项
              </button>
            </div>
          </div>
        ) : null}

        {/* 快速手动建卡输入条 */}
        {quickTitleOpen && (!collapsed || mobileOpen || !pinned) ? (
          <div className="mt-2 flex items-center gap-2 rounded-xl border border-border bg-surface-elevated p-1.5">
            <input
              type="text"
              autoFocus
              placeholder="输入电影或游戏名，直接生成文字封面卡片…"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submitQuickTitle();
                if (e.key === "Escape") setQuickTitleOpen(false);
              }}
              className="min-w-0 flex-1 bg-transparent px-2 text-xs text-foreground placeholder:text-muted/70 outline-none sm:text-sm"
            />
            <button
              type="button"
              onClick={submitQuickTitle}
              className="rounded-lg bg-foreground px-3 py-1.5 text-xs font-semibold text-canvas hover:opacity-90"
            >
              添加
            </button>
            <button
              type="button"
              onClick={() => setQuickTitleOpen(false)}
              className="rounded-lg px-2 py-1.5 text-xs text-muted hover:text-foreground"
            >
              取消
            </button>
          </div>
        ) : null}

        {/* 卡片投放区 */}
        {!collapsed || mobileOpen || !pinned ? (
          <div className="relative mt-1.5">
            <div
              ref={setTrayRefs}
              onScroll={updateScrollState}
              className={cn(
                "rounded-xl border p-1.5 transition-colors",
                isFileDragging || isOver
                  ? "border-dashed border-amber-400 bg-amber-400/5"
                  : "border-border/70 bg-canvas/55",
                mobileOpen
                  ? "max-h-[42dvh] overflow-y-auto p-2"
                  : pinned
                    ? "overflow-x-auto"
                    : "min-h-[112px] p-2.5",
              )}
            >
              <SortableContext
                id="unranked"
                items={items.map((i) => i.id)}
                strategy={rectSortingStrategy}
              >
                {items.length > 0 ? (
                  <div
                    className={cn(
                      "flex gap-1.5",
                      isDockedDesktop
                        ? "flex-nowrap items-start"
                        : "flex-wrap items-start gap-2",
                    )}
                  >
                    {items.map((item) => (
                      <SortableWorkCard
                        key={item.id}
                        item={item}
                        containerId="unranked"
                        aspectRatio={aspectRatio}
                        density={density}
                        variant={useDockThumb ? "pool-dock" : "board"}
                        showTitle={showTitle}
                        isInTier={false}
                        horizontalScroll={isDockedDesktop}
                        onEdit={onEditItem}
                        onReturnToPool={onReturnToPool}
                        onRemove={onRemoveItem}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="flex min-h-[64px] flex-col items-center justify-center gap-1 text-center text-muted">
                    <UploadCloud className="h-4 w-4 opacity-60" />
                    <p className="text-xs">
                      {isFileDragging
                        ? "松开鼠标即可导入图片到待排池"
                        : "待排池为空，点「在线搜索 / 批量传图」或按 Ctrl+V 粘贴封面"}
                    </p>
                  </div>
                )}
              </SortableContext>
            </div>

            {/* 桌面固定态水平溢出渐隐与轻量左右滚动按钮 */}
            {isDockedDesktop && canScrollLeft ? (
              <div className="pointer-events-none absolute inset-y-px left-px flex items-center rounded-l-xl bg-gradient-to-r from-surface via-surface/80 to-transparent pl-1 pr-4">
                <button
                  type="button"
                  aria-label="向左滚动待排作品"
                  onClick={() => scrollTrayBy(-280)}
                  className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-foreground shadow-sm transition-colors hover:bg-surface-elevated"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>
            ) : null}
            {isDockedDesktop && canScrollRight ? (
              <div className="pointer-events-none absolute inset-y-px right-px flex items-center rounded-r-xl bg-gradient-to-l from-surface via-surface/80 to-transparent pl-4 pr-1">
                <button
                  type="button"
                  aria-label="向右滚动待排作品"
                  onClick={() => scrollTrayBy(280)}
                  className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-foreground shadow-sm transition-colors hover:bg-surface-elevated"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
