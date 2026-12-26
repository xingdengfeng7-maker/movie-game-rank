"use client";

import React, { useRef, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy } from "@dnd-kit/sortable";
import { ImagePlus, Plus, Search, Sparkles, Trash2, UploadCloud } from "lucide-react";
import type { CardAspectRatio, RankItem } from "@/types/rank";
import { cn } from "@/lib/utils";
import { SortableWorkCard } from "@/components/WorkCard";

interface UnrankedPoolProps {
  items: RankItem[];
  aspectRatio: CardAspectRatio;
  showTitle: boolean;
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
  items,
  aspectRatio,
  showTitle,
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
  const [isFileDragging, setIsFileDragging] = useState(false);
  const [quickTitleOpen, setQuickTitleOpen] = useState(false);
  const [quickTitle, setQuickTitle] = useState("");

  const { setNodeRef, isOver } = useDroppable({
    id: "unranked",
    data: {
      type: "container",
      containerId: "unranked",
    },
  });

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

  return (
    <section
      aria-label="待排作品池"
      data-export-ignore="true"
      onDragOver={handleFileDragOver}
      onDragLeave={handleFileDragLeave}
      onDrop={handleFileDrop}
      className={cn(
        "mt-6 rounded-2xl border bg-surface p-4 shadow-sm transition-colors sm:p-5",
        isFileDragging
          ? "border-amber-400 bg-amber-400/5 ring-2 ring-amber-400/40"
          : isOver
            ? "border-amber-400/70"
            : "border-border",
      )}
    >
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm font-semibold text-foreground">待排作品池</h2>
          <span className="rounded-full bg-surface-elevated px-2.5 py-0.5 text-xs font-medium text-muted">
            {items.length}
          </span>
          <span className="hidden text-xs text-muted md:inline">
            支持拖入多图文件或按 Ctrl+V 直接粘贴剪贴板图片
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

          <button
            type="button"
            onClick={onSearch}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-600 transition-colors hover:bg-amber-500/20 dark:text-amber-300"
          >
            <Search className="h-3.5 w-3.5" />
            在线搜索
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-foreground px-3 py-1.5 text-xs font-semibold text-canvas transition-opacity hover:opacity-90"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            批量传图
          </button>

          <button
            type="button"
            onClick={() => setQuickTitleOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-border/60"
          >
            <Plus className="h-3.5 w-3.5" />
            手动建卡
          </button>

          <button
            type="button"
            onClick={onLoadDemoCards}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
          >
            <Sparkles className="h-3.5 w-3.5" />
            载入示例
          </button>

          {items.length > 0 ? (
            <button
              type="button"
              onClick={onClearPool}
              title="清空待排池"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-muted transition-colors hover:bg-red-500/10 hover:text-red-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
              清空
            </button>
          ) : null}
        </div>
      </div>

      {quickTitleOpen ? (
        <div className="mb-3.5 flex items-center gap-2 rounded-xl border border-border bg-surface-elevated p-2.5">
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
            className="flex-1 bg-transparent px-2 text-sm text-foreground placeholder:text-muted/70 outline-none"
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
            className="rounded-lg px-2.5 py-1.5 text-xs text-muted hover:text-foreground"
          >
            取消
          </button>
        </div>
      ) : null}

      <div
        ref={setNodeRef}
        className="min-h-[126px] rounded-xl border border-dashed border-border/90 bg-canvas/45 p-3"
      >
        <SortableContext
          id="unranked"
          items={items.map((i) => i.id)}
          strategy={rectSortingStrategy}
        >
          {items.length > 0 ? (
            <div className="flex flex-wrap items-start gap-2.5">
              {items.map((item) => (
                <SortableWorkCard
                  key={item.id}
                  item={item}
                  containerId="unranked"
                  aspectRatio={aspectRatio}
                  showTitle={showTitle}
                  isInTier={false}
                  onEdit={onEditItem}
                  onReturnToPool={onReturnToPool}
                  onRemove={onRemoveItem}
                />
              ))}
            </div>
          ) : (
            <div className="flex min-h-[100px] flex-col items-center justify-center gap-2 text-center text-muted">
              <UploadCloud className="h-6 w-6 opacity-60" />
              <p className="text-xs">
                {isFileDragging
                  ? "松开鼠标即可导入图片到待排池"
                  : "待排池已清空，可以拖入图片、按 Ctrl+V 粘贴截图，或点「批量传图 / 载入示例」"}
              </p>
            </div>
          )}
        </SortableContext>
      </div>
    </section>
  );
}
