"use client";

import React, { useEffect, useRef, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy } from "@dnd-kit/sortable";
import { ArrowDown, ArrowUp, Check, SlidersHorizontal, Trash2 } from "lucide-react";
import type { CardAspectRatio, RankItem, TierLabelStyle, TierRow } from "@/types/rank";
import { DEFAULT_TIER_STYLE, TIER_COLOR_PALETTE } from "@/lib/presets";
import { cn } from "@/lib/utils";
import { SortableWorkCard } from "@/components/WorkCard";

interface TierRowCardProps {
  tier: TierRow;
  items: Record<string, RankItem>;
  aspectRatio: CardAspectRatio;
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

function renderTierBadgeLabel(label: string, style: TierLabelStyle) {
  switch (style) {
    case "variety-stroke":
      return (
        <span
          className="relative z-10 inline-block break-words pl-[0.05em] text-lg font-black leading-tight tracking-[0.05em] text-white sm:text-[21px]"
          style={{
            textShadow:
              "-1.5px -1.5px 0 rgba(15,17,21,0.78), 1.5px -1.5px 0 rgba(15,17,21,0.78), -1.5px 1.5px 0 rgba(15,17,21,0.78), 1.5px 1.5px 0 rgba(15,17,21,0.78), 0 -1.5px 0 rgba(15,17,21,0.78), 0 1.5px 0 rgba(15,17,21,0.78), -1.5px 0 0 rgba(15,17,21,0.78), 1.5px 0 0 rgba(15,17,21,0.78), 0 3px 0 rgba(15,17,21,0.55)",
          }}
        >
          {label}
        </span>
      );
    case "editorial-serif":
      return (
        <span className="relative z-10 flex flex-col items-center justify-center gap-1.5">
          <span aria-hidden="true" className="h-px w-7 bg-white/60" />
          <span
            className="inline-block break-words pl-[0.12em] text-lg font-bold leading-tight tracking-[0.12em] text-white sm:text-[20px]"
            style={{
              fontFamily:
                '"Songti SC", "STSong", "Noto Serif SC", "SimSun", Georgia, serif',
              textShadow: "0 1px 4px rgba(0,0,0,0.34), 0 1px 1px rgba(0,0,0,0.28)",
            }}
          >
            {label}
          </span>
          <span aria-hidden="true" className="h-px w-7 bg-white/60" />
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
            className="relative z-10 inline-block -skew-x-6 break-words pl-[0.04em] text-lg font-black leading-tight tracking-[0.04em] text-white sm:text-[21px]"
            style={{
              textShadow:
                "2px 2px 0 rgba(0,0,0,0.38), 0 4px 10px rgba(0,0,0,0.28)",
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
            className="pointer-events-none absolute inset-0 flex select-none items-center justify-center text-[54px] font-black leading-none text-white/[0.16]"
          >
            {label.trim().slice(0, 1)}
          </span>
          <span
            className="relative z-10 inline-block break-words pl-[0.08em] text-lg font-extrabold leading-tight tracking-[0.08em] text-white sm:text-[19px]"
            style={{
              textShadow:
                "0 0 14px rgba(255,255,255,0.42), 0 2px 5px rgba(0,0,0,0.46)",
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
          className="relative z-10 inline-block break-words pl-[0.06em] text-lg font-black leading-tight tracking-[0.06em] text-white sm:text-xl"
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
  const [draftLabel, setDraftLabel] = useState(tier.label);
  const popoverRef = useRef<HTMLDivElement>(null);

  const { setNodeRef, isOver } = useDroppable({
    id: tier.id,
    data: {
      type: "container",
      containerId: tier.id,
    },
  });

  useEffect(() => {
    setDraftLabel(tier.label);
  }, [tier.label]);

  useEffect(() => {
    if (!editorOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setEditorOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [editorOpen]);

  const tierItems = tier.itemIds
    .map((id) => items[id])
    .filter((item): item is RankItem => Boolean(item));

  const commitLabel = () => {
    const trimmed = draftLabel.trim();
    if (trimmed && trimmed !== tier.label) {
      onUpdateTier(tier.id, { label: trimmed });
    } else {
      setDraftLabel(tier.label);
    }
  };

  return (
    <div
      data-tier-id={tier.id}
      data-tier-label={tier.label}
      className={cn(
        "group/row relative flex min-h-[96px] items-stretch transition-colors",
        isOver && "bg-surface-elevated/70",
      )}
    >
      {/* 左侧档位色块标签：纯白文字 + 绝对居中 + 5 种艺术字样式 */}
      <div className="relative w-20 shrink-0 sm:w-24">
        <button
          type="button"
          onClick={() => setEditorOpen((v) => !v)}
          title="点击自定义档位名称、颜色与顺序"
          className={cn(
            "relative flex h-full w-full items-center justify-center overflow-hidden px-2 py-3 text-center transition-opacity hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/80",
            tierStyle === "cinema-bold" &&
              "shadow-[inset_0_1px_0_rgba(255,255,255,0.2),inset_0_-1px_0_rgba(0,0,0,0.12)]",
          )}
          style={{ backgroundColor: tier.color, color: "#FFFFFF" }}
        >
          {renderTierBadgeLabel(tier.label, tierStyle)}
          <span
            data-export-ignore="true"
            className="pointer-events-none absolute inset-x-0 bottom-1.5 z-20 flex items-center justify-center gap-0.5 text-[10px] font-medium text-white/90 opacity-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)] transition-opacity group-hover/row:opacity-90"
          >
            <SlidersHorizontal className="h-2.5 w-2.5" />
            调整
          </span>
        </button>

        {editorOpen ? (
          <div
            ref={popoverRef}
            data-export-ignore="true"
            className="absolute left-2 top-full z-40 mt-2 w-64 rounded-xl border border-border bg-surface p-3.5 shadow-2xl shadow-black/40"
          >
            <div className="mb-3">
              <label className="mb-1 block text-[11px] font-medium text-muted">
                档位名称
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={draftLabel}
                  onChange={(e) => setDraftLabel(e.target.value)}
                  onBlur={commitLabel}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      commitLabel();
                      setEditorOpen(false);
                    }
                  }}
                  maxLength={12}
                  className="w-full rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-sm text-foreground outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => {
                    commitLabel();
                    setEditorOpen(false);
                  }}
                  title="保存"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-foreground text-canvas transition-opacity hover:opacity-90"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mb-3">
              <label className="mb-1.5 block text-[11px] font-medium text-muted">
                档位颜色
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {TIER_COLOR_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`选择颜色 ${hex}`}
                    onClick={() => onUpdateTier(tier.id, { color: hex })}
                    className={cn(
                      "h-7 rounded-md border transition-transform hover:scale-105",
                      tier.color.toLowerCase() === hex.toLowerCase()
                        ? "border-foreground ring-2 ring-foreground/30"
                        : "border-black/15 dark:border-white/10",
                    )}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-muted">{tier.color}</span>
                <label className="cursor-pointer rounded-md border border-border bg-surface-elevated px-2 py-1 text-[11px] text-foreground hover:bg-border/60">
                  自定义色值
                  <input
                    type="color"
                    value={tier.color}
                    onChange={(e) => onUpdateTier(tier.id, { color: e.target.value })}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-border pt-2.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => onMoveTier(tier.id, "up")}
                  title="上移档位"
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-border text-muted transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={index === totalTiers - 1}
                  onClick={() => onMoveTier(tier.id, "down")}
                  title="下移档位"
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-border text-muted transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>
              <button
                type="button"
                disabled={totalTiers <= 1}
                onClick={() => {
                  setEditorOpen(false);
                  onDeleteTier(tier.id);
                }}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-red-500 transition-colors hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Trash2 className="h-3.5 w-3.5" />
                删除
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* 右侧拖拽放置区 */}
      <div
        ref={setNodeRef}
        className={cn(
          "flex flex-1 flex-wrap items-start gap-2.5 p-2.5 transition-colors",
          isOver && "ring-2 ring-inset ring-amber-400/60",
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
            className="flex min-h-[76px] w-full items-center justify-center rounded-lg border border-dashed border-border/80 text-xs text-muted/75"
          >
            拖入作品到「{tier.label}」
          </div>
        ) : null}
      </div>
    </div>
  );
}
