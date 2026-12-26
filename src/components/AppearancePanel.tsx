"use client";

import React from "react";
import { Moon, Sun } from "lucide-react";
import type {
  CardAspectRatio,
  CardDensity,
  ThemeMode,
  TierLabelStyle,
} from "@/types/rank";
import {
  ASPECT_RATIO_LABELS,
  CARD_DENSITY_LABELS,
  TIER_LABEL_STYLES,
} from "@/lib/presets";
import { cn } from "@/lib/utils";
import { TierBadgeText } from "@/components/TierRowCard";

const RATIOS: CardAspectRatio[] = ["2:3", "3:4", "16:9", "1:1"];
const DENSITIES: CardDensity[] = ["compact", "standard", "comfortable"];

interface AppearancePanelProps {
  tierStyle: TierLabelStyle;
  aspectRatio: CardAspectRatio;
  density: CardDensity;
  showTitles: boolean;
  theme: ThemeMode;
  onChangeTierStyle: (style: TierLabelStyle) => void;
  onChangeAspectRatio: (ratio: CardAspectRatio) => void;
  onChangeDensity: (density: CardDensity) => void;
  onToggleShowTitles: () => void;
  onChangeTheme: (theme: ThemeMode) => void;
}

export function AppearancePanel({
  tierStyle,
  aspectRatio,
  density,
  showTitles,
  theme,
  onChangeTierStyle,
  onChangeAspectRatio,
  onChangeDensity,
  onToggleShowTitles,
  onChangeTheme,
}: AppearancePanelProps) {
  return (
    <div className="space-y-4 p-4">
      {/* 档位字体 */}
      <section>
        <p className="mb-2 text-[11px] font-semibold text-muted">档位字体</p>
        <div className="grid grid-cols-1 gap-1.5">
          {TIER_LABEL_STYLES.map((opt) => {
            const active = opt.id === tierStyle;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeTierStyle(opt.id)}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-lg border p-1.5 pr-3 text-left transition-colors",
                  active
                    ? "border-amber-400/70 bg-amber-400/10"
                    : "border-border bg-canvas/40 hover:bg-surface-elevated",
                )}
              >
                <span
                  className="relative flex h-8 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md"
                  style={{ backgroundColor: "#EF4444", color: "#FFFFFF" }}
                >
                  <TierBadgeText label="夯" style={opt.id} compact />
                </span>
                <span className="min-w-0 flex-1 text-xs font-semibold text-foreground">
                  {opt.label}
                </span>
                {active ? (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      {/* 卡片显示 */}
      <section className="space-y-2.5 border-t border-border pt-3.5">
        <p className="text-[11px] font-semibold text-muted">卡片显示</p>

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-foreground">作品名称</span>
          <div className="inline-flex rounded-lg border border-border bg-canvas p-0.5">
            <button
              type="button"
              onClick={() => {
                if (!showTitles) onToggleShowTitles();
              }}
              className={cn(
                "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
                showTitles
                  ? "bg-foreground text-canvas shadow-sm"
                  : "text-muted hover:text-foreground",
              )}
            >
              显示
            </button>
            <button
              type="button"
              onClick={() => {
                if (showTitles) onToggleShowTitles();
              }}
              className={cn(
                "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
                !showTitles
                  ? "bg-foreground text-canvas shadow-sm"
                  : "text-muted hover:text-foreground",
              )}
            >
              隐藏
            </button>
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-xs text-foreground">封面比例</span>
          <div className="grid grid-cols-4 gap-1 rounded-lg border border-border bg-canvas p-0.5">
            {RATIOS.map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => onChangeAspectRatio(ratio)}
                className={cn(
                  "rounded-md py-1 text-[11px] font-medium transition-colors",
                  aspectRatio === ratio
                    ? "bg-foreground text-canvas shadow-sm"
                    : "text-muted hover:text-foreground",
                )}
              >
                {ratio}
                <span className="sr-only"> {ASPECT_RATIO_LABELS[ratio]}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-xs text-foreground">卡片密度</span>
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-canvas p-0.5">
            {DENSITIES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onChangeDensity(d)}
                className={cn(
                  "rounded-md py-1 text-[11px] font-medium transition-colors",
                  density === d
                    ? "bg-foreground text-canvas shadow-sm"
                    : "text-muted hover:text-foreground",
                )}
              >
                {CARD_DENSITY_LABELS[d]}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 页面主题 */}
      <section className="border-t border-border pt-3.5">
        <p className="mb-2 text-[11px] font-semibold text-muted">页面主题</p>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            aria-pressed={theme === "dark"}
            onClick={() => onChangeTheme("dark")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium transition-colors",
              theme === "dark"
                ? "border-amber-400/70 bg-amber-400/10 text-foreground"
                : "border-border bg-canvas/40 text-muted hover:text-foreground",
            )}
          >
            <Moon className="h-3.5 w-3.5" />
            暗色画廊
          </button>
          <button
            type="button"
            aria-pressed={theme === "light"}
            onClick={() => onChangeTheme("light")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium transition-colors",
              theme === "light"
                ? "border-amber-400/70 bg-amber-400/10 text-foreground"
                : "border-border bg-canvas/40 text-muted hover:text-foreground",
            )}
          >
            <Sun className="h-3.5 w-3.5" />
            浅色极简
          </button>
        </div>
      </section>
    </div>
  );
}
