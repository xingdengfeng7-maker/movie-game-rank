import {
  DEFAULT_EXPORT_CONFIG,
  type ExportConfig,
  type ExportLayoutMode,
  type ExportScale,
} from "@/types/export";

const EXPORT_PREFS_KEY = "mgr_export_prefs_v1";

function isValidLayout(value: unknown): value is ExportLayoutMode {
  return value === "auto" || value === "standard" || value === "compact";
}

function isValidScale(value: unknown): value is ExportScale {
  return value === 1 || value === 2 || value === 3;
}

/** 读取轻量导出偏好（独立 localStorage 键，仅含枚举/布尔/数值，不触碰榜单存档） */
export function loadExportPrefs(): ExportConfig {
  if (typeof window === "undefined") return { ...DEFAULT_EXPORT_CONFIG };
  try {
    const raw = window.localStorage.getItem(EXPORT_PREFS_KEY);
    if (!raw) return { ...DEFAULT_EXPORT_CONFIG };
    const parsed = JSON.parse(raw) as Partial<ExportConfig>;
    return {
      layout: isValidLayout(parsed.layout) ? parsed.layout : DEFAULT_EXPORT_CONFIG.layout,
      scale: isValidScale(parsed.scale) ? parsed.scale : DEFAULT_EXPORT_CONFIG.scale,
      showTitles:
        typeof parsed.showTitles === "boolean" || parsed.showTitles === null
          ? parsed.showTitles
          : DEFAULT_EXPORT_CONFIG.showTitles,
      showEmptyTiers:
        typeof parsed.showEmptyTiers === "boolean"
          ? parsed.showEmptyTiers
          : DEFAULT_EXPORT_CONFIG.showEmptyTiers,
      showStats:
        typeof parsed.showStats === "boolean"
          ? parsed.showStats
          : DEFAULT_EXPORT_CONFIG.showStats,
      showSubtitle:
        typeof parsed.showSubtitle === "boolean"
          ? parsed.showSubtitle
          : DEFAULT_EXPORT_CONFIG.showSubtitle,
      showFooterBrand:
        typeof parsed.showFooterBrand === "boolean"
          ? parsed.showFooterBrand
          : DEFAULT_EXPORT_CONFIG.showFooterBrand,
      showSortHint:
        typeof parsed.showSortHint === "boolean"
          ? parsed.showSortHint
          : DEFAULT_EXPORT_CONFIG.showSortHint,
      showNoteBadge:
        typeof parsed.showNoteBadge === "boolean"
          ? parsed.showNoteBadge
          : DEFAULT_EXPORT_CONFIG.showNoteBadge,
    };
  } catch {
    return { ...DEFAULT_EXPORT_CONFIG };
  }
}

export function saveExportPrefs(config: ExportConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(EXPORT_PREFS_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors for optional UI prefs
  }
}

export function resetExportPrefs(): ExportConfig {
  const fresh = { ...DEFAULT_EXPORT_CONFIG };
  saveExportPrefs(fresh);
  return fresh;
}

export function isDefaultExportConfig(config: ExportConfig): boolean {
  return (
    config.layout === DEFAULT_EXPORT_CONFIG.layout &&
    config.scale === DEFAULT_EXPORT_CONFIG.scale &&
    config.showTitles === DEFAULT_EXPORT_CONFIG.showTitles &&
    config.showEmptyTiers === DEFAULT_EXPORT_CONFIG.showEmptyTiers &&
    config.showStats === DEFAULT_EXPORT_CONFIG.showStats &&
    config.showSubtitle === DEFAULT_EXPORT_CONFIG.showSubtitle &&
    config.showFooterBrand === DEFAULT_EXPORT_CONFIG.showFooterBrand &&
    config.showSortHint === DEFAULT_EXPORT_CONFIG.showSortHint &&
    config.showNoteBadge === DEFAULT_EXPORT_CONFIG.showNoteBadge
  );
}
