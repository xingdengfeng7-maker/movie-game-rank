import type { CardAspectRatio, CardDensity, RankBoard, RankItem, TierRow } from "@/types/rank";
import type { ExportConfig, ExportScale } from "@/types/export";

export const STANDARD_EXPORT_WIDTH = 1200;
export const MAX_CANVAS_WIDTH = 6400;
export const MAX_CANVAS_HEIGHT = 12000;
export const MAX_CANVAS_AREA = 48_000_000;

const BOARD_CARD_WIDTH: Record<CardDensity, Record<CardAspectRatio, number>> = {
  compact: {
    "2:3": 78,
    "3:4": 84,
    "1:1": 90,
    "16:9": 144,
  },
  standard: {
    "2:3": 90,
    "3:4": 96,
    "1:1": 104,
    "16:9": 164,
  },
  comfortable: {
    "2:3": 106,
    "3:4": 114,
    "1:1": 120,
    "16:9": 192,
  },
};

function aspectFactor(ratio: CardAspectRatio): number {
  switch (ratio) {
    case "2:3":
      return 3 / 2;
    case "3:4":
      return 4 / 3;
    case "16:9":
      return 9 / 16;
    case "1:1":
    default:
      return 1;
  }
}

export interface ComputedExportTier {
  tier: TierRow;
  items: RankItem[];
}

export interface ExportLayoutMetrics {
  logicalWidth: number;
  outerPad: number;
  headerPadX: number;
  headerPadY: number;
  labelW: number;
  rowPad: number;
  cardGap: number;
  cardW: number;
  cardH: number;
  rowMinH: number;
  emptyRowMinH: number;
  titleFontSize: number;
  subtitleFontSize: number;
  badgeFontSizeScale: number;
  footerPadX: number;
  footerPadY: number;
  effectiveShowTitles: boolean;
  visibleTiers: ComputedExportTier[];
  rankedCount: number;
  totalCount: number;
  maxPerTier: number;
  isEmptyResult: boolean;
  estimatedHeight: number;
}

export interface SafeScaleResult {
  requestedScale: ExportScale;
  effectiveScale: number;
  downgraded: boolean;
  exceedsEvenAt1x: boolean;
  pixelWidth: number;
  pixelHeight: number;
  warning?: string;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function computeExportLayout(
  board: RankBoard,
  config: ExportConfig,
): ExportLayoutMetrics {
  const density: CardDensity = board.cardDensity ?? "compact";
  const ratio: CardAspectRatio = board.aspectRatio;
  const effectiveShowTitles = config.showTitles ?? board.showTitles;

  const allTierRows: ComputedExportTier[] = board.tiers.map((tier) => ({
    tier,
    items: tier.itemIds
      .map((id) => board.items[id])
      .filter((item): item is RankItem => Boolean(item)),
  }));

  const visibleTiers = config.showEmptyTiers
    ? allTierRows
    : allTierRows.filter((row) => row.items.length > 0);

  const rankedCount = allTierRows.reduce((sum, r) => sum + r.items.length, 0);
  const totalCount = Object.keys(board.items).length;
  const maxPerTier = visibleTiers.reduce((max, r) => Math.max(max, r.items.length), 0);
  const isEmptyResult = visibleTiers.length === 0;

  let outerPad = 14;
  let headerPadX = 24;
  let headerPadY = 18;
  let labelW = 104;
  let rowPad = 10;
  let cardGap = density === "comfortable" ? 12 : density === "standard" ? 10 : 8;
  let cardW = BOARD_CARD_WIDTH[density][ratio];
  let titleFontSize = 26;
  let subtitleFontSize = 13;
  let footerPadX = 20;
  let footerPadY = 9;
  let badgeFontSizeScale = 1;

  if (config.layout === "compact") {
    outerPad = 10;
    headerPadX = 16;
    headerPadY = 12;
    labelW = 84;
    rowPad = 6;
    cardGap = 6;
    const minCardW = ratio === "16:9" ? 128 : ratio === "1:1" ? 80 : 74;
    cardW = Math.max(minCardW, Math.round(BOARD_CARD_WIDTH[density][ratio] * 0.92));
    titleFontSize = 21;
    subtitleFontSize = 12;
    footerPadX = 14;
    footerPadY = 7;
    badgeFontSizeScale = 0.88;
  }

  const cardH = Math.round(cardW * aspectFactor(ratio));
  const rowMinH = Math.max(config.layout === "compact" ? 72 : 84, cardH + rowPad * 2);
  const emptyRowMinH = config.layout === "compact" ? 50 : 64;

  let logicalWidth: number;
  if (config.layout === "standard") {
    logicalWidth = STANDARD_EXPORT_WIDTH;
  } else if (config.layout === "auto") {
    // 根据单档最大数量 + 封面比例自适应宽度，避免少图过宽或多图过长
    const colsForContent = Math.max(1, maxPerTier);
    const chromeW = outerPad * 2 + 2 + labelW + rowPad * 2;
    const titleLength = Array.from(board.title || "未命名排行榜").length;
    const minTitleW = clamp(titleLength * 24 + (config.showStats ? 220 : 80), 680, 960);

    if (colsForContent <= 3) {
      const naturalW = chromeW + colsForContent * cardW + Math.max(0, colsForContent - 1) * cardGap + 24;
      const maxW = ratio === "16:9" ? 1040 : 900;
      logicalWidth = clamp(Math.max(naturalW, minTitleW), 720, maxW);
    } else if (colsForContent <= 6) {
      const naturalW = chromeW + colsForContent * cardW + Math.max(0, colsForContent - 1) * cardGap + 24;
      const maxW = ratio === "16:9" ? 1240 : 1100;
      logicalWidth = clamp(Math.max(naturalW, 900), 900, maxW);
    } else if (colsForContent <= 10) {
      const naturalW = chromeW + colsForContent * cardW + Math.max(0, colsForContent - 1) * cardGap + 24;
      const maxW = ratio === "16:9" ? 1400 : 1280;
      logicalWidth = clamp(Math.max(naturalW, 1100), 1100, maxW);
    } else {
      const targetCols = Math.min(colsForContent, ratio === "16:9" ? 8 : 13);
      const naturalW = chromeW + targetCols * cardW + Math.max(0, targetCols - 1) * cardGap + 24;
      logicalWidth = clamp(naturalW, 1280, 1440);
    }
  } else {
    // compact 紧凑分享：按实际内容高密度收敛
    const chromeW = outerPad * 2 + 2 + labelW + rowPad * 2;
    const maxCols = ratio === "16:9" ? 6 : 9;
    const targetCols = Math.max(3, Math.min(maxPerTier || 3, maxCols));
    const naturalW = chromeW + targetCols * cardW + Math.max(0, targetCols - 1) * cardGap + 12;
    logicalWidth = clamp(naturalW, 640, ratio === "16:9" ? 1080 : 960);
  }

  // 估算高度（预览渲染后会以 ResizeObserver 实测值为准）
  const innerContentW = Math.max(120, logicalWidth - outerPad * 2 - 2 - labelW - rowPad * 2);
  const colsPerRow = Math.max(1, Math.floor((innerContentW + cardGap) / (cardW + cardGap)));
  const headerH =
    headerPadY * 2 +
    titleFontSize * 1.25 +
    (config.showSubtitle && board.subtitle.trim() ? subtitleFontSize * 1.5 + 4 : 0);
  const rowsH = visibleTiers.reduce((acc, row) => {
    if (row.items.length === 0) return acc + emptyRowMinH;
    const lines = Math.ceil(row.items.length / colsPerRow);
    return acc + Math.max(rowMinH, lines * cardH + Math.max(0, lines - 1) * cardGap + rowPad * 2);
  }, 0);
  const footerH = config.showSortHint || config.showFooterBrand ? footerPadY * 2 + 16 : 0;
  const estimatedHeight = Math.round(outerPad * 2 + 2 + headerH + rowsH + footerH);

  return {
    logicalWidth: Math.round(logicalWidth),
    outerPad,
    headerPadX,
    headerPadY,
    labelW,
    rowPad,
    cardGap,
    cardW,
    cardH,
    rowMinH,
    emptyRowMinH,
    titleFontSize,
    subtitleFontSize,
    badgeFontSizeScale,
    footerPadX,
    footerPadY,
    effectiveShowTitles,
    visibleTiers,
    rankedCount,
    totalCount,
    maxPerTier,
    isEmptyResult,
    estimatedHeight,
  };
}

/**
 * 计算安全导出像素倍率，避免超过浏览器 Canvas 宽度/高度/面积上限。
 * 若请求的倍率（如 3x）超出限制，会明确返回 downgraded 与中文提示。
 */
export function resolveSafeExportScale(
  logicalWidth: number,
  logicalHeight: number,
  requestedScale: ExportScale,
): SafeScaleResult {
  const safeW = Math.max(1, Math.round(logicalWidth));
  const safeH = Math.max(1, Math.round(logicalHeight));
  const candidates: number[] =
    requestedScale === 3
      ? [3, 2, 1.5, 1]
      : requestedScale === 2
        ? [2, 1.5, 1]
        : [1];

  const fits = (scale: number) =>
    Math.round(safeW * scale) <= MAX_CANVAS_WIDTH &&
    Math.round(safeH * scale) <= MAX_CANVAS_HEIGHT &&
    Math.round(safeW * scale) * Math.round(safeH * scale) <= MAX_CANVAS_AREA;

  for (const scale of candidates) {
    if (fits(scale)) {
      const downgraded = scale < requestedScale;
      return {
        requestedScale,
        effectiveScale: scale,
        downgraded,
        exceedsEvenAt1x: false,
        pixelWidth: Math.round(safeW * scale),
        pixelHeight: Math.round(safeH * scale),
        warning: downgraded
          ? `当前榜单画布较大，已从 ${requestedScale}x 自动调整为 ${scale}x 以避免浏览器内存溢出（预计 ${Math.round(safeW * scale)} × ${Math.round(safeH * scale)} px）。`
          : undefined,
      };
    }
  }

  return {
    requestedScale,
    effectiveScale: 1,
    downgraded: requestedScale > 1,
    exceedsEvenAt1x: true,
    pixelWidth: safeW,
    pixelHeight: safeH,
    warning: "当前榜单尺寸超过浏览器安全绘图上限（高度 > 12000px 或总像素 > 4800 万），请隐藏空档位或切换为紧凑分享后重试。",
  };
}
