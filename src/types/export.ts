/** 导出排版模式：自动适配 / 标准宽版 / 紧凑分享 */
export type ExportLayoutMode = "auto" | "standard" | "compact";

/** 导出像素倍率 */
export type ExportScale = 1 | 2 | 3;

/** 独立高清导出配置（绝不修改原榜单 RankBoard 数据） */
export interface ExportConfig {
  layout: ExportLayoutMode;
  scale: ExportScale;
  /** null 表示跟随当前榜单的 showTitles 设置 */
  showTitles: boolean | null;
  showEmptyTiers: boolean;
  showStats: boolean;
  showSubtitle: boolean;
  showFooterBrand: boolean;
  showSortHint: boolean;
  showNoteBadge: boolean;
}

export const DEFAULT_EXPORT_CONFIG: ExportConfig = {
  layout: "standard",
  scale: 2,
  showTitles: null,
  showEmptyTiers: true,
  showStats: true,
  showSubtitle: true,
  showFooterBrand: true,
  showSortHint: true,
  showNoteBadge: false,
};

export interface ExportResult {
  filename: string;
  width: number;
  height: number;
  requestedScale: ExportScale;
  effectiveScale: number;
  downgraded: boolean;
  warning?: string;
}
