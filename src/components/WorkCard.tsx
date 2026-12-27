"use client";

import React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { MessageSquareText, Pencil, Undo2, X } from "lucide-react";
import type { CardAspectRatio, CardDensity, RankItem } from "@/types/rank";
import { displayCoverUrl } from "@/lib/cover-url";
import { cn } from "@/lib/utils";

const ASPECT_CLASS_MAP: Record<CardDensity, Record<CardAspectRatio, string>> = {
  compact: {
    "2:3": "w-[68px] sm:w-[78px] aspect-[2/3]",
    "3:4": "w-[72px] sm:w-[84px] aspect-[3/4]",
    "1:1": "w-[78px] sm:w-[90px] aspect-square",
    "16:9": "w-[124px] sm:w-[144px] aspect-video",
  },
  standard: {
    "2:3": "w-[78px] sm:w-[90px] aspect-[2/3]",
    "3:4": "w-[82px] sm:w-[96px] aspect-[3/4]",
    "1:1": "w-[88px] sm:w-[104px] aspect-square",
    "16:9": "w-[140px] sm:w-[164px] aspect-video",
  },
  comfortable: {
    "2:3": "w-[88px] sm:w-[106px] aspect-[2/3]",
    "3:4": "w-[94px] sm:w-[114px] aspect-[3/4]",
    "1:1": "w-[102px] sm:w-[120px] aspect-square",
    "16:9": "w-[160px] sm:w-[192px] aspect-video",
  },
};

const POOL_DOCK_ASPECT_MAP: Record<CardAspectRatio, string> = {
  "2:3": "w-[58px] aspect-[2/3]",
  "3:4": "w-[64px] aspect-[3/4]",
  "1:1": "w-[72px] aspect-square",
  "16:9": "w-[116px] aspect-video",
};

export type WorkCardVariant = "board" | "pool-dock";

interface WorkCardBodyProps {
  item: RankItem;
  aspectRatio: CardAspectRatio;
  density?: CardDensity;
  variant?: WorkCardVariant;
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
  density = "compact",
  variant = "board",
  showTitle,
  isDragging = false,
  isOverlay = false,
  isInTier = false,
  onEdit,
  onReturnToPool,
  onRemove,
}: WorkCardBodyProps) {
  const isDock = variant === "pool-dock";
  return (
    <div
      title={item.title}
      className={cn(
        "group relative select-none overflow-hidden border border-black/15 bg-surface-elevated transition-[box-shadow,transform,border-color] duration-150 dark:border-white/10",
        isDock ? "rounded-md" : "rounded-lg",
        isDock ? POOL_DOCK_ASPECT_MAP[aspectRatio] : ASPECT_CLASS_MAP[density][aspectRatio],
        isDragging && "opacity-30 ring-2 ring-amber-400/75",
        isOverlay &&
          "scale-[1.03] cursor-grabbing border-white/30 shadow-xl shadow-black/45 ring-2 ring-amber-400/70",
        !isDragging &&
          !isOverlay &&
          "cursor-grab hover:border-foreground/30 hover:shadow-md",
      )}
    >
      {/* 使用原生 img 并关闭默认拖拽，由 @dnd-kit 统一接管，保障 html-to-image 导图清晰 */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={displayCoverUrl(item.coverUrl)}
        alt={item.title}
        draggable={false}
        crossOrigin="anonymous"
        className="pointer-events-none h-full w-full object-cover object-center"
      />

      {item.note ? (
        <div
          data-export-ignore="true"
          title={item.note}
          className={cn(
            "pointer-events-none absolute left-1 top-1 z-10 flex items-center justify-center rounded-full bg-black/70 text-amber-300 shadow-sm backdrop-blur-sm",
            isDock ? "h-4 w-4" : "h-5 w-5",
          )}
        >
          <MessageSquareText className={isDock ? "h-2.5 w-2.5" : "h-3 w-3"} />
        </div>
      ) : null}

      {showTitle ? (
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/72 to-transparent",
            isDock ? "px-1 pb-0.5 pt-3.5" : "px-1 pb-1 pt-5 sm:px-1.5",
          )}
        >
          <p
            className={cn(
              "truncate font-semibold leading-tight text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.9)]",
              isDock ? "text-[10px]" : "text-[10px] sm:text-[11px]",
            )}
          >
            {item.title}
          </p>
        </div>
      ) : null}

      {!isOverlay ? (
        <div
          data-export-ignore="true"
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") e.stopPropagation();
          }}
          className="card-actions absolute right-1 top-1 z-20 flex items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100"
        >
          {onEdit ? (
            <button
              type="button"
              aria-label={`编辑 ${item.title}`}
              title="编辑作品"
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.focus({ preventScroll: true });
                onEdit();
              }}
              className="flex h-6 w-6 items-center justify-center rounded-md bg-black/75 text-white/95 backdrop-blur-sm transition-colors hover:bg-black"
            >
              <Pencil className="h-3 w-3" />
            </button>
          ) : null}
          {isInTier && onReturnToPool ? (
            <button
              type="button"
              aria-label={`退回待排池 ${item.title}`}
              title="退回待排池"
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onReturnToPool();
              }}
              className="flex h-6 w-6 items-center justify-center rounded-md bg-black/75 text-white/95 backdrop-blur-sm transition-colors hover:bg-amber-500 hover:text-black"
            >
              <Undo2 className="h-3 w-3" />
            </button>
          ) : null}
          {!isInTier && onRemove ? (
            <button
              type="button"
              aria-label={`删除 ${item.title}`}
              title="删除卡片"
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onRemove();
              }}
              className="flex h-6 w-6 items-center justify-center rounded-md bg-black/75 text-white/95 backdrop-blur-sm transition-colors hover:bg-red-500"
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
  density?: CardDensity;
  variant?: WorkCardVariant;
  showTitle: boolean;
  isInTier: boolean;
  horizontalScroll?: boolean;
  onEdit: (item: RankItem) => void;
  onReturnToPool: (itemId: string) => void;
  onRemove: (itemId: string) => void;
}

export function SortableWorkCard({
  item,
  containerId,
  aspectRatio,
  density = "compact",
  variant = "board",
  showTitle,
  isInTier,
  horizontalScroll = false,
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
      variant,
    },
  });

  const touched = React.useRef(false);
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      data-item-id={item.id}
      data-card-variant={variant}
      onPointerDownCapture={(e) => { touched.current = e.pointerType === "touch"; }}
      onClickCapture={(e) => {
        // 移动端/触摸点击直接打开编辑与快捷移动面板，不依赖 hover
        if (e.detail > 0 && (touched.current || window.matchMedia("(pointer: coarse)").matches) && !isDragging) {
          e.stopPropagation();
          e.currentTarget.focus({ preventScroll: true });
          onEdit(item);
        }
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        e.currentTarget.focus({ preventScroll: true });
        onEdit(item);
      }}
      className={cn(
        "shrink-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-amber-400",
        horizontalScroll ? "touch-pan-x" : "touch-pan-y",
      )}
    >
      <WorkCardBody
        item={item}
        aspectRatio={aspectRatio}
        density={density}
        variant={variant}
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
