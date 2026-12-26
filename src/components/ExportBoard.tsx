"use client";

import React from "react";
import { MessageSquareText } from "lucide-react";
import type { RankBoard, ThemeMode } from "@/types/rank";
import type { ExportConfig } from "@/types/export";
import { DEFAULT_TIER_STYLE, MODE_PRESETS } from "@/lib/presets";
import { displayCoverUrl } from "@/lib/cover-url";
import { computeExportLayout } from "@/lib/export-layout";
import { TierBadgeText } from "@/components/TierRowCard";

interface ExportBoardProps {
  board: RankBoard;
  config: ExportConfig;
  theme: ThemeMode;
  boardRef?: React.Ref<HTMLDivElement>;
}

const THEME_PALETTE = {
  dark: {
    canvas: "#0F1115",
    surface: "#181B22",
    elevated: "#20242E",
    border: "#2A2F3A",
    foreground: "#F3F4F6",
    muted: "#9CA3AF",
    cardBorder: "rgba(255,255,255,0.10)",
    shadow: "0 12px 32px rgba(0,0,0,0.32)",
  },
  light: {
    canvas: "#F6F7F9",
    surface: "#FFFFFF",
    elevated: "#F0F2F5",
    border: "#E5E7EB",
    foreground: "#111827",
    muted: "#6B7280",
    cardBorder: "rgba(15,23,42,0.12)",
    shadow: "0 8px 24px rgba(15,23,42,0.06)",
  },
} as const;

/**
 * 独立于视口宽度的净版分享榜单渲染器：
 * - 不使用 Tailwind 响应式断点（sm:/md:/lg:），确保手机端与桌面端导出结果排版一致。
 * - 不含任何工具栏、待排池、编辑/删除按钮、空行虚线占位或悬停提示。
 * - ExportPreviewModal 实时预览与实际 PNG 下载共用同一套渲染逻辑。
 */
export function ExportBoard({ board, config, theme, boardRef }: ExportBoardProps) {
  const palette = THEME_PALETTE[theme];
  const layout = computeExportLayout(board, config);
  const tierStyle = board.tierStyle ?? DEFAULT_TIER_STYLE;
  const progressPercent =
    layout.totalCount > 0 ? Math.round((layout.rankedCount / layout.totalCount) * 100) : 0;
  const hasSubtitle = config.showSubtitle && Boolean(board.subtitle.trim());
  const hasFooter = config.showSortHint || config.showFooterBrand;
  const titleFontSize = layout.titleFontSize;
  const badgeFontSize = Math.round(
    (layout.cardW <= 76 ? 16 : 19) * layout.badgeFontSizeScale,
  );

  return (
    <div
      ref={boardRef}
      data-export-board="true"
      className={theme === "dark" ? "dark" : ""}
      style={{
        width: layout.logicalWidth,
        padding: layout.outerPad,
        backgroundColor: palette.canvas,
        color: palette.foreground,
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Segoe UI", Roboto, sans-serif',
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          overflow: "hidden",
          borderRadius: config.layout === "compact" ? 12 : 16,
          border: `1px solid ${palette.border}`,
          backgroundColor: palette.surface,
          boxShadow: palette.shadow,
        }}
      >
        {/* 头部标题与统计 */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 16,
            borderBottom: `1px solid ${palette.border}`,
            padding: `${layout.headerPadY}px ${layout.headerPadX}px`,
          }}
        >
          <div style={{ minWidth: 0, flex: 1 }}>
            <h1
              style={{
                margin: 0,
                fontSize: titleFontSize,
                fontWeight: 700,
                lineHeight: 1.25,
                letterSpacing: "-0.02em",
                color: palette.foreground,
                overflowWrap: "anywhere",
              }}
            >
              {board.title || "未命名排行榜"}
            </h1>
            {hasSubtitle ? (
              <p
                style={{
                  margin: "5px 0 0",
                  fontSize: layout.subtitleFontSize,
                  lineHeight: 1.45,
                  color: palette.muted,
                  overflowWrap: "anywhere",
                }}
              >
                {board.subtitle}
              </p>
            ) : null}
          </div>

          {config.showStats ? (
            <div
              style={{
                flexShrink: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
                gap: 6,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
                <span
                  style={{
                    whiteSpace: "nowrap",
                    borderRadius: 9999,
                    backgroundColor: palette.elevated,
                    color: palette.muted,
                    padding: "2px 10px",
                    fontWeight: 500,
                  }}
                >
                  {MODE_PRESETS[board.mode].shortLabel}榜单
                </span>
                <span
                  style={{
                    whiteSpace: "nowrap",
                    fontWeight: 600,
                    color: palette.foreground,
                  }}
                >
                  已排 {layout.rankedCount} / {layout.totalCount}
                </span>
              </div>
              <div
                style={{
                  width: config.layout === "compact" ? 96 : 124,
                  height: 4,
                  overflow: "hidden",
                  borderRadius: 9999,
                  backgroundColor: palette.elevated,
                }}
              >
                <div
                  style={{
                    width: `${progressPercent}%`,
                    height: "100%",
                    borderRadius: 9999,
                    backgroundColor: "#F59E0B",
                  }}
                />
              </div>
            </div>
          ) : null}
        </div>

        {/* 档位主体 */}
        <div>
          {layout.visibleTiers.map(({ tier, items }, idx) => {
            const labelLen = Array.from(tier.label.trim()).length;
            const computedBadgeSize =
              labelLen >= 5
                ? Math.max(12, badgeFontSize - 5)
                : labelLen >= 4
                  ? Math.max(13, badgeFontSize - 3)
                  : badgeFontSize;

            return (
              <div
                key={tier.id}
                style={{
                  display: "flex",
                  alignItems: "stretch",
                  minHeight: items.length === 0 ? layout.emptyRowMinH : layout.rowMinH,
                  borderTop: idx === 0 ? "none" : `1px solid ${palette.border}`,
                }}
              >
                <div
                  style={{
                    position: "relative",
                    width: layout.labelW,
                    flexShrink: 0,
                    backgroundColor: tier.color,
                    color: "#FFFFFF",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                    padding: "8px 6px",
                    textAlign: "center",
                    fontSize: computedBadgeSize,
                    boxSizing: "border-box",
                  }}
                >
                  <TierBadgeText
                    forExport
                    label={tier.label}
                    style={tierStyle}
                    compact={config.layout === "compact"}
                  />
                </div>

                <div
                  data-export-items=""
                  style={{
                    flex: 1,
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "flex-start",
                    gap: layout.cardGap,
                    padding: layout.rowPad,
                    boxSizing: "border-box",
                  }}
                >
                  {items.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        position: "relative",
                        width: layout.cardW,
                        height: layout.cardH,
                        flexShrink: 0,
                        overflow: "hidden",
                        borderRadius: config.layout === "compact" ? 6 : 8,
                        border: `1px solid ${palette.cardBorder}`,
                        backgroundColor: palette.elevated,
                        boxSizing: "border-box",
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={displayCoverUrl(item.coverUrl)}
                        alt={item.title}
                        crossOrigin="anonymous"
                        style={{
                          display: "block",
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          objectPosition: "center",
                        }}
                      />

                      {config.showNoteBadge && item.note ? (
                        <div
                          style={{
                            position: "absolute",
                            left: 4,
                            top: 4,
                            width: 18,
                            height: 18,
                            borderRadius: 9999,
                            backgroundColor: "rgba(0,0,0,0.72)",
                            color: "#FCD34D",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <MessageSquareText size={11} />
                        </div>
                      ) : null}

                      {layout.effectiveShowTitles ? (
                        <div
                          style={{
                            position: "absolute",
                            left: 0,
                            right: 0,
                            bottom: 0,
                            background:
                              "linear-gradient(to top, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.72) 55%, rgba(0,0,0,0) 100%)",
                            padding: config.layout === "compact" ? "16px 4px 3px" : "20px 6px 4px",
                          }}
                        >
                          <p
                            style={{
                              margin: 0,
                              fontSize: config.layout === "compact" ? 10 : 11,
                              fontWeight: 600,
                              lineHeight: 1.25,
                              color: "#FFFFFF",
                              textShadow: "0 1px 2px rgba(0,0,0,0.9)",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {item.title}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* 底部说明与项目署名 */}
        {hasFooter ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent:
                config.showSortHint && config.showFooterBrand
                  ? "space-between"
                  : config.showFooterBrand
                    ? "flex-end"
                    : "flex-start",
              borderTop: `1px solid ${palette.border}`,
              padding: `${layout.footerPadY}px ${layout.footerPadX}px`,
              fontSize: 11,
              color: palette.muted,
              opacity: 0.85,
            }}
          >
            {config.showSortHint ? (
              <span>从左到右按个人主观喜好排序 · 越靠左越夯</span>
            ) : null}
            {config.showFooterBrand ? (
              <span style={{ whiteSpace: "nowrap", fontWeight: 500, letterSpacing: "0.02em" }}>
                movie-game-rank
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
