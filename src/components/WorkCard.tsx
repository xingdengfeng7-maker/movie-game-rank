"use client";

import React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { MessageSquareText, Pencil, Undo2, X } from "lucide-react";
import type { CardAspectRatio, RankItem } from "@/types/rank";
import { displayCoverUrl } from "@/lib/cover-url";
import { cn } from "@/lib/utils";

const ASPECT_CLASS_MAP: Record<CardAspectRatio, string> = {
  "2:3": "w-[76px] sm:w-[84px] aspect-[2/3]",
  "3:4": "w-[84px] sm:w-[94px] aspect-[3/4]",
  "1:1": "w-[90px] sm:w-[100px] aspect-square",
  "16:9": "w-[144px] sm:w-[162px] aspect-video",
};

interface WorkCardBodyProps {
  item: RankItem;
  aspectRatio: CardAspectRatio;
  showTitle: boolean;
  isDragging?: boolean;
  isOverlay?: boolean;
  isInTier?: boolean;
  onEdit?: () => void;
  onReturnToPool?: () => void;
  onRemove?: () => void;
}

export function WorkCardBody({
  item,
  aspectRatio,
  showTitle,
  isDragging = false,
  isOverlay = false,
  isInTier = false,
  onEdit,
  onReturnToPool,
  onRemove,
}: WorkCardBodyProps) {
  return (
    <div
      className={cn(
        "group relative select-none overflow-hidden rounded-lg border border-black/15 bg-surface-elevated shadow-sm transition-shadow dark:border-white/10",
        ASPECT_CLASS_MAP[aspectRatio],
        isDragging && "opacity-30 ring-2 ring-amber-400/70",
        isOverlay &&
          "scale-[1.04] rotate-[1deg] cursor-grabbing shadow-2xl shadow-black/50 ring-2 ring-white/40",
        !isDragging && !isOverlay && "cursor-grab hover:shadow-md hover:ring-1 hover:ring-foreground/25",
      )}
    >
      {/* 使用原生 img 并关闭默认拖拽，由 @dnd-kit 统一接管，保障 html-to-image 导图清晰 */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={displayCoverUrl(item.coverUrl)}
        alt={item.title}
        draggable={false}
        crossOrigin="anonymous"
        className="h-full w-full object-cover object-center pointer-events-none"
      />

      {item.note ? (
        <div
          title={item.note}
          className="absolute left-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-amber-300 backdrop-blur-sm"
        >
          <MessageSquareText className="h-3 w-3" />
        </div>
      ) : null}

      {showTitle ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/88 via-black/52 to-transparent px-2 pb-1.5 pt-5">
          <p className="truncate text-[11px] font-semibold leading-tight text-white drop-shadow-sm">
            {item.title}
          </p>
        </div>
      ) : null}

      {!isOverlay ? (
        <div
          data-export-ignore="true"
          className="absolute right-1 top-1 flex items-center gap-1 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100"
        >
          {onEdit ? (
            <button
              type="button"
              aria-label={`编辑 ${item.title}`}
              title="编辑作品"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              className="flex h-6 w-6 items-center justify-center rounded-md bg-black/70 text-white/90 backdrop-blur-sm transition-colors hover:bg-black hover:text-white"
            >
              <Pencil className="h-3 w-3" />
            </button>
          ) : null}
          {isInTier && onReturnToPool ? (
            <button
              type="button"
              aria-label={`退回待排池 ${item.title}`}
              title="退回待排池"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onReturnToPool();
              }}
              className="flex h-6 w-6 items-center justify-center rounded-md bg-black/70 text-white/90 backdrop-blur-sm transition-colors hover:bg-amber-500 hover:text-black"
            >
              <Undo2 className="h-3 w-3" />
            </button>
          ) : null}
          {!isInTier && onRemove ? (
            <button
              type="button"
              aria-label={`删除 ${item.title}`}
              title="删除卡片"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onRemove();
              }}
              className="flex h-6 w-6 items-center justify-center rounded-md bg-black/70 text-white/90 backdrop-blur-sm transition-colors hover:bg-red-500 hover:text-white"
            >
              <X className="h-3 w-3" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

interface SortableWorkCardProps {
  item: RankItem;
  containerId: string;
  aspectRatio: CardAspectRatio;
  showTitle: boolean;
  isInTier: boolean;
  onEdit: (item: RankItem) => void;
  onReturnToPool: (itemId: string) => void;
  onRemove: (itemId: string) => void;
}

export function SortableWorkCard({
  item,
  containerId,
  aspectRatio,
  showTitle,
  isInTier,
  onEdit,
  onReturnToPool,
  onRemove,
}: SortableWorkCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    data: {
      type: "item",
      containerId,
    },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    touchAction: "none",
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      data-item-id={item.id}
      className="shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg"
    >
      <WorkCardBody
        item={item}
        aspectRatio={aspectRatio}
        showTitle={showTitle}
        isDragging={isDragging}
        isInTier={isInTier}
        onEdit={() => onEdit(item)}
        onReturnToPool={() => onReturnToPool(item.id)}
        onRemove={() => onRemove(item.id)}
      />
    </div>
  );
}
