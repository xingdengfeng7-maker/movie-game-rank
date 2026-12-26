/** 榜单模式：电影、游戏或自定义 */
export type BoardMode = "movie" | "game" | "custom";

/** 卡片封面比例 */
export type CardAspectRatio = "2:3" | "16:9" | "3:4" | "1:1";

/** 界面主题模式 */
export type ThemeMode = "dark" | "light";

/** 单个作品来源 */
export type RankItemSource = "local" | "paste" | "tmdb" | "steam" | "rawg" | "demo";

/** 单张待排或已排作品卡片 */
export interface RankItem {
  id: string;
  title: string;
  coverUrl: string;
  subtitle?: string;
  year?: number;
  platform?: string;
  note?: string;
  source?: RankItemSource;
  externalId?: string;
  createdAt: string;
}

/** 单个排行档位行（如：夯 / 顶级 / 人上人 / NPC / 拉完了） */
export interface TierRow {
  id: string;
  label: string;
  color: string;
  itemIds: string[];
}

/** 一份完整的年度/主题排行榜单 */
export interface RankBoard {
  id: string;
  /** Schema 版本号，后续改动须保持向前兼容并提供迁移 */
  schemaVersion: 1;
  title: string;
  subtitle: string;
  year: number;
  mode: BoardMode;
  aspectRatio: CardAspectRatio;
  showTitles: boolean;
  tiers: TierRow[];
  unrankedIds: string[];
  items: Record<string, RankItem>;
  createdAt: string;
  updatedAt: string;
}

/** 导出/导入的 JSON 包类型：完整备份或待排模板包 */
export type TemplatePackageType = "full-board" | "template-pack";

/** 导出/分享用的 JSON 数据包 */
export interface TemplatePackage {
  schemaVersion: 1;
  type: TemplatePackageType;
  exportedAt: string;
  board: RankBoard;
}
