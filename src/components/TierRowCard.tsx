"use client";

import React, { useRef, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy } from "@dnd-kit/sortable";
import { SlidersHorizontal } from "lucide-react";
import type {
  CardAspectRatio,
  CardDensity,
  RankItem,
  TierLabelStyle,
  TierRow,
} from "@/types/rank";
import { DEFAULT_TIER_STYLE } from "@/lib/presets";
import { cn } from "@/lib/utils";
import { SortableWorkCard } from "@/components/WorkCard";
import { TierEditorPopover } from "@/components/TierEditorPopover";

interface TierRowCardProps {
  tier: TierRow;
  items: Record<string, RankItem>;
  aspectRatio: CardAspectRatio;
  density?: CardDensity;
  showTitle: boolean;
  tierStyle?: TierLabelStyle;
  index: number;
  totalTiers: number;
  onUpdateTier: (tierId: string, patch: Partial<Pick<TierRow, "label" | "color">>) => void;
  onMoveTier: (tierId: string, direction: "up" | "down") => void;
  onDeleteTier: (tierId: string) => void;
  onEditItem: (item: RankItem) => void;
  onReturnToPool: (itemId: string) => void;
  onRemoveItem: (itemId: string) => void;
}

export function TierBadgeText({
  label,
  style,
  compact = false,
  forExport = false,
}: {
  label: string;
  style: TierLabelStyle;
  compact?: boolean;
  forExport?: boolean;
}) {
  const len = Array.from(label.trim()).length;
  // 分享画布固定使用桌面端字号，工作台仍跟随断点。
  const sizes = forExport
    ? ["text-[19px]", "text-base", "text-[15px]"]
    : ["text-base sm:text-[19px]", "text-[15px] sm:text-base", "text-sm sm:text-[15px]"];
  const baseSize = compact
    ? len >= 4 ? "text-xs" : "text-sm"
    : sizes[len >= 5 ? 2 : len >= 4 ? 1 : 0];

  switch (style) {
    case "variety-stroke":
      return (
        <span
          className={cn(
            "relative z-10 inline-block max-w-full break-words pl-[0.04em] font-black leading-tight tracking-[0.04em] text-white",
            baseSize,
          )}
          style={{
            textShadow:
              "-1.5px -1.5px 0 rgba(15,17,21,0.78), 1.5px -1.5px 0 rgba(15,17,21,0.78), -1.5px 1.5px 0 rgba(15,17,21,0.78), 1.5px 1.5px 0 rgba(15,17,21,0.78), 0 -1.5px 0 rgba(15,17,21,0.78), 0 1.5px 0 rgba(15,17,21,0.78), -1.5px 0 0 rgba(15,17,21,0.78), 1.5px 0 0 rgba(15,17,21,0.78), 0 3px 0 rgba(15,17,21,0.52)",
          }}
        >
          {label}
        </span>
      );
    case "editorial-serif":
      return (
        <span className="relative z-10 flex flex-col items-center justify-center gap-1">
          <span
            aria-hidden="true"
            className={cn("h-px bg-white/60", compact ? "w-4" : "w-6")}
          />
          <span
            className={cn(
              "inline-block max-w-full break-words pl-[0.09em] font-bold leading-tight tracking-[0.09em] text-white",
              baseSize,
            )}
            style={{
              fontFamily:
                '"Songti SC", "STSong", "Noto Serif SC", "SimSun", Georgia, serif',
              textShadow: "0 1px 4px rgba(0,0,0,0.34), 0 1px 1px rgba(0,0,0,0.28)",
            }}
          >
            {label}
          </span>
          <span
            aria-hidden="true"
            className={cn("h-px bg-white/60", compact ? "w-4" : "w-6")}
          />
        </span>
      );
    case "esports-italic":
      return (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/20 via-transparent to-black/20"
          />
          <span
            className={cn(
              "relative z-10 inline-block max-w-full -skew-x-6 break-words pl-[0.04em] font-black leading-tight tracking-[0.04em] text-white",
              baseSize,
            )}
            style={{
              textShadow:
                "2px 2px 0 rgba(0,0,0,0.36), 0 4px 10px rgba(0,0,0,0.26)",
            }}
          >
            {label}
          </span>
        </>
      );
    case "emboss-glow":
      return (
        <>
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-0 flex select-none items-center justify-center font-black leading-none text-white/[0.16]",
              compact ? "text-2xl" : "text-[48px]",
            )}
          >
            {label.trim().slice(0, 1)}
          </span>
          <span
            className={cn(
              "relative z-10 inline-block max-w-full break-words pl-[0.06em] font-extrabold leading-tight tracking-[0.06em] text-white",
              baseSize,
            )}
            style={{
              textShadow:
                "0 0 12px rgba(255,255,255,0.4), 0 2px 5px rgba(0,0,0,0.44)",
            }}
          >
            {label}
          </span>
        </>
      );
    case "cinema-bold":
    default:
      return (
        <span
          className={cn(
            "relative z-10 inline-block max-w-full break-words pl-[0.05em] font-black leading-tight tracking-[0.05em] text-white",
            baseSize,
          )}
          style={{
            textShadow:
              "0 2px 6px rgba(0,0,0,0.36), 0 1px 1px rgba(0,0,0,0.32)",
          }}
        >
          {label}
        </span>
      );
  }
}

export function TierRowCard({
  tier,
  items,
  aspectRatio,
  density = "compact",
  showTitle,
  tierStyle = DEFAULT_TIER_STYLE,
  index,
  totalTiers,
  onUpdateTier,
  onMoveTier,
  onDeleteTier,
  onEditItem,
  onReturnToPool,
  onRemoveItem,
}: TierRowCardProps) {
  const [editorOpen, setEditorOpen] = useState(false);
  const badgeBtnRef = useRef<HTMLButtonElement>(null);

  const { setNodeRef, isOver } = useDroppable({
    id: tier.id,
    data: {
      type: "container",
      containerId: tier.id,
    },
  });

  const tierItems = tier.itemIds
    .map((id) => items[id])
    .filter((item): item is RankItem => Boolean(item));

  const minHeightClass =
    tierItems.length === 0
      ? density === "comfortable"
        ? "min-h-[84px]"
        : "min-h-[72px]"
      : density === "comfortable"
        ? "min-h-[112px]"
        : "min-h-[88px]";

  const gapClass =
    density === "comfortable"
      ? "gap-3 p-3"
      : density === "standard"
        ? "gap-2.5 p-2.5"
        : "gap-2 p-2 sm:p-2.5";

  return (
    <div
      data-tier-id={tier.id}
      data-tier-label={tier.label}
      className={cn(
        "group/row relative flex items-stretch transition-colors duration-150",
        minHeightClass,
        isOver && "bg-amber-500/[0.06] dark:bg-amber-400/[0.07]",
      )}
    >
      {/* 左侧档位色块标签：纯白文字 + 严格居中 + Portal 弹出编辑器防裁切 */}
      <div className="relative w-[76px] shrink-0 sm:w-24">
        <button
          ref={badgeBtnRef}
          type="button"
          onClick={() => setEditorOpen((v) => !v)}
          title="点击编辑档位名称、颜色与顺序"
          aria-expanded={editorOpen}
          className={cn(
            "relative flex h-full w-full items-center justify-center overflow-hidden px-1.5 py-2.5 text-center transition-opacity hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/85",
            tierStyle === "cinema-bold" &&
              "shadow-[inset_0_1px_0_rgba(255,255,255,0.2),inset_0_-1px_0_rgba(0,0,0,0.12)]",
          )}
          style={{ backgroundColor: tier.color, color: "#FFFFFF" }}
        >
          <TierBadgeText label={tier.label} style={tierStyle} />
          <span
            data-export-ignore="true"
            className="pointer-events-none absolute inset-x-0 bottom-1 z-20 flex items-center justify-center gap-0.5 text-[10px] font-medium text-white/90 opacity-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)] transition-opacity duration-150 group-hover/row:opacity-90"
          >
            <SlidersHorizontal className="h-2.5 w-2.5" />
            调整
          </span>
        </button>

        <TierEditorPopover
          open={editorOpen}
          anchorRef={badgeBtnRef}
          tier={tier}
          index={index}
          totalTiers={totalTiers}
          onClose={() => setEditorOpen(false)}
          onUpdateTier={onUpdateTier}
          onMoveTier={onMoveTier}
          onDeleteTier={onDeleteTier}
        />
      </div>

      {/* 右侧拖拽放置区 */}
      <div
        ref={setNodeRef}
        data-export-items=""
        className={cn(
          "flex flex-1 flex-wrap items-start transition-colors duration-150",
          gapClass,
          isOver && "ring-2 ring-inset ring-amber-400/65",
        )}
      >
        <SortableContext
          id={tier.id}
          items={tierItems.map((i) => i.id)}
          strategy={rectSortingStrategy}
        >
          {tierItems.map((item) => (
            <SortableWorkCard
              key={item.id}
              item={item}
              containerId={tier.id}
              aspectRatio={aspectRatio}
              density={density}
              showTitle={showTitle}
              isInTier
              onEdit={onEditItem}
              onReturnToPool={onReturnToPool}
              onRemove={onRemoveItem}
            />
          ))}
        </SortableContext>

        {tierItems.length === 0 ? (
          <div
            data-export-ignore="true"
            className={cn(
              "flex h-full min-h-[52px] w-full items-center justify-center rounded-lg text-xs transition-colors",
              isOver
                ? "border border-dashed border-amber-400/70 bg-amber-400/10 font-medium text-amber-600 dark:text-amber-300"
                : "text-muted/50",
            )}
          >
            {isOver ? `松开即可放入「${tier.label}」` : `拖入作品到「${tier.label}」`}
          </div>
        ) : null}
      </div>
    </div>
  );
}
