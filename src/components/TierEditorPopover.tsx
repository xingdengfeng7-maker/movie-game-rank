"use client";

import React, { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Check, Trash2 } from "lucide-react";
import type { TierRow } from "@/types/rank";
import { TIER_COLOR_PALETTE } from "@/lib/presets";
import { cn } from "@/lib/utils";
import { FloatingMenu } from "@/components/FloatingMenu";

interface TierEditorPopoverProps {
  open: boolean;
  anchorRef: React.RefObject<HTMLElement | null>;
  tier: TierRow;
  index: number;
  totalTiers: number;
  onClose: () => void;
  onUpdateTier: (tierId: string, patch: Partial<Pick<TierRow, "label" | "color">>) => void;
  onMoveTier: (tierId: string, direction: "up" | "down") => void;
  onDeleteTier: (tierId: string) => void;
}

export function TierEditorPopover({
  open,
  anchorRef,
  tier,
  index,
  totalTiers,
  onClose,
  onUpdateTier,
  onMoveTier,
  onDeleteTier,
}: TierEditorPopoverProps) {
  const [draftLabel, setDraftLabel] = useState(tier.label);

  useEffect(() => {
    setDraftLabel(tier.label);
  }, [tier.label, open]);

  const commitLabel = () => {
    const trimmed = draftLabel.trim();
    if (trimmed && trimmed !== tier.label) {
      onUpdateTier(tier.id, { label: trimmed });
    } else {
      setDraftLabel(tier.label);
    }
  };

  return (
    <FloatingMenu
      open={open}
      anchorRef={anchorRef}
      onClose={() => {
        commitLabel();
        onClose();
      }}
      title={`编辑档位「${tier.label}」`}
      ariaLabel={`编辑档位 ${tier.label}`}
      align="left"
      widthClass="w-64"
    >
      <div className="p-3.5" data-tier-editor={tier.id}>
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
                  onClose();
                }
              }}
              maxLength={12}
              className="w-full rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-sm text-foreground outline-none focus:border-amber-400"
            />
            <button
              type="button"
              onClick={() => {
                commitLabel();
                onClose();
              }}
              title="保存名称"
              aria-label="保存名称"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-foreground text-canvas transition-opacity hover:opacity-90"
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
                  "h-8 rounded-md border transition-transform hover:scale-105 sm:h-7",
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
            <label className="cursor-pointer rounded-md border border-border bg-surface-elevated px-2.5 py-1 text-[11px] text-foreground transition-colors hover:bg-border/60">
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
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => onMoveTier(tier.id, "up")}
              title="上移档位"
              aria-label="上移档位"
              className="flex h-8 w-8 items-center justify-center rounded-md border border-border text-muted transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={index === totalTiers - 1}
              onClick={() => onMoveTier(tier.id, "down")}
              title="下移档位"
              aria-label="下移档位"
              className="flex h-8 w-8 items-center justify-center rounded-md border border-border text-muted transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            type="button"
            disabled={totalTiers <= 1}
            onClick={() => {
              onClose();
              onDeleteTier(tier.id);
            }}
            className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-red-500 transition-colors hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Trash2 className="h-3.5 w-3.5" />
            删除档位
          </button>
        </div>
      </div>
    </FloatingMenu>
  );
}
