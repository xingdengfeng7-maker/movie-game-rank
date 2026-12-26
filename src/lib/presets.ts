import type {
  BoardMode,
  CardAspectRatio,
  RankBoard,
  TemplatePackage,
  TemplatePackageType,
  TierLabelStyle,
  TierRow,
} from "@/types/rank";
import { createId } from "@/lib/utils";

export interface TierPreset {
  label: string;
  color: string;
}

export interface ModePreset {
  mode: BoardMode;
  label: string;
  shortLabel: string;
  defaultAspectRatio: CardAspectRatio;
  defaultTitle: (year: number) => string;
  defaultSubtitle: string;
  description: string;
}

/** 经典“从夯到拉”五档默认配色（与 AGENTS.md 视觉令牌一致） */
export const DEFAULT_TIERS: readonly TierPreset[] = [
  { label: "夯", color: "#EF4444" },
  { label: "顶级", color: "#F97316" },
  { label: "人上人", color: "#EAB308" },
  { label: "NPC", color: "#22C55E" },
  { label: "拉完了", color: "#64748B" },
] as const;

/** 档位色板（10 个克制、高辨识度的画廊色） */
export const TIER_COLOR_PALETTE: readonly string[] = [
  "#EF4444",
  "#F97316",
  "#EAB308",
  "#22C55E",
  "#64748B",
  "#06B6D4",
  "#3B82F6",
  "#6366F1",
  "#A855F7",
  "#EC4899",
] as const;

/** 电影 / 游戏 / 自定义三模式预设 */
export const MODE_PRESETS: Record<BoardMode, ModePreset> = {
  movie: {
    mode: "movie",
    label: "电影模式",
    shortLabel: "电影",
    defaultAspectRatio: "2:3",
    defaultTitle: (year) => `${year} 年度电影 · 从夯到拉`,
    defaultSubtitle: "记录这一年最打动我（或最让我无语）的大银幕时刻",
    description: "默认 2:3 竖版电影海报比例",
  },
  game: {
    mode: "game",
    label: "游戏模式",
    shortLabel: "游戏",
    defaultAspectRatio: "2:3",
    defaultTitle: (year) => `${year} 年度游戏 · 从夯到拉`,
    defaultSubtitle: "按个人主观通关体验排个座次，越靠左越夯",
    description: "默认 2:3 竖版游戏封面（紧凑不切字，可切 16:9 横图）",
  },
  custom: {
    mode: "custom",
    label: "自定义模式",
    shortLabel: "自定义",
    defaultAspectRatio: "1:1",
    defaultTitle: (year) => `${year} 个人万物 · 从夯到拉`,
    defaultSubtitle: "番剧、专辑、书籍或任何想排名的东西",
    description: "默认 1:1 通用方图比例",
  },
};

export interface TierStyleOption {
  id: TierLabelStyle;
  label: string;
  description: string;
}

/** 左侧档位艺术字 5 种可选方案（均使用纯 CSS，兼容 html-to-image 2x PNG 导图） */
export const TIER_LABEL_STYLES: readonly TierStyleOption[] = [
  {
    id: "esports-italic",
    label: "电竞斜切体",
    description: "加粗斜切 + 斜向切光底纹 + 锐利阴影，年度影游榜张力十足（默认）",
  },
  {
    id: "cinema-bold",
    label: "影院海报黑",
    description: "特粗现代黑体 + 柔和立体投影 + 细腻内高光边，经典百搭",
  },
  {
    id: "variety-stroke",
    label: "综艺描边体",
    description: "高辨识度粗字 + 8 向深色外描边 + 硬朗双层立体影，爆款梗感最强",
  },
  {
    id: "editorial-serif",
    label: "烫金印章体",
    description: "典雅粗衬线体 + 上下对称细线，电影影单文艺质感",
  },
  {
    id: "emboss-glow",
    label: "浮雕光晕体",
    description: "粗体柔光浮雕投影 + 背后超大水印底字，层次精致",
  },
] as const;

export const DEFAULT_TIER_STYLE: TierLabelStyle = "esports-italic";

export const ASPECT_RATIO_LABELS: Record<CardAspectRatio, string> = {
  "2:3": "2:3 海报",
  "16:9": "16:9 横图",
  "3:4": "3:4 竖图",
  "1:1": "1:1 方图",
};

/** 生成默认五档行数据 */
export function createDefaultTierRows(): TierRow[] {
  return DEFAULT_TIERS.map((tier) => ({
    id: createId("tier"),
    label: tier.label,
    color: tier.color,
    itemIds: [],
  }));
}

/** 创建一份干净的年度/主题排行榜单 */
export function createBoard(
  mode: BoardMode,
  year: number = new Date().getFullYear(),
): RankBoard {
  const preset = MODE_PRESETS[mode];
  const now = new Date().toISOString();

  return {
    id: createId("board"),
    schemaVersion: 1,
    title: preset.defaultTitle(year),
    subtitle: preset.defaultSubtitle,
    year,
    mode,
    aspectRatio: preset.defaultAspectRatio,
    showTitles: true,
    tierStyle: DEFAULT_TIER_STYLE,
    tiers: createDefaultTierRows(),
    unrankedIds: [],
    items: {},
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * 构建导出用的 JSON 数据包：
 * - full-board：完整保留档位内排名与作品
 * - template-pack：清空所有档位内排名，将全部作品放入待排池，方便他人一键开排
 */
export function buildTemplatePackage(
  board: RankBoard,
  type: TemplatePackageType,
): TemplatePackage {
  const cloned: RankBoard = JSON.parse(JSON.stringify(board));
  if (type === "template-pack") {
    const allIds: string[] = [];
    const seen = new Set<string>();
    for (const tier of cloned.tiers) {
      for (const id of tier.itemIds) {
        if (!seen.has(id) && cloned.items[id]) {
          seen.add(id);
          allIds.push(id);
        }
      }
      tier.itemIds = [];
    }
    for (const id of cloned.unrankedIds) {
      if (!seen.has(id) && cloned.items[id]) {
        seen.add(id);
        allIds.push(id);
      }
    }
    cloned.unrankedIds = allIds;
  }

  return {
    schemaVersion: 1,
    type,
    exportedAt: new Date().toISOString(),
    board: cloned,
  };
}
