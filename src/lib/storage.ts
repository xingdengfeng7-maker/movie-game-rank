import { get, set } from "idb-keyval";
import type {
  BoardMode,
  CardAspectRatio,
  RankBoard,
  RankItem,
  TemplatePackageType,
  ThemeMode,
  TierLabelStyle,
} from "@/types/rank";
import { DEFAULT_TIER_STYLE, TIER_LABEL_STYLES } from "@/lib/presets";
import { createId } from "@/lib/utils";

const BOARDS_KEY = "mgr_boards_v1";
const ACTIVE_BOARD_KEY = "mgr_active_board_id_v1";
const THEME_KEY = "mgr_theme_v1";

const VALID_MODES = new Set<BoardMode>(["movie", "game", "custom"]);
const VALID_RATIOS = new Set<CardAspectRatio>(["2:3", "16:9", "3:4", "1:1"]);
const VALID_TIER_STYLES = new Set<TierLabelStyle>(
  TIER_LABEL_STYLES.map((option) => option.id),
);

export interface StudioState {
  boards: RankBoard[];
  activeBoardId: string;
}

/** 从 IndexedDB 加载多年度榜单状态 */
export async function loadStudioState(): Promise<StudioState | null> {
  try {
    const [boards, activeBoardId] = await Promise.all([
      get<RankBoard[]>(BOARDS_KEY),
      get<string>(ACTIVE_BOARD_KEY),
    ]);
    if (!Array.isArray(boards) || boards.length === 0) {
      return null;
    }
    const validActive =
      typeof activeBoardId === "string" && boards.some((b) => b.id === activeBoardId)
        ? activeBoardId
        : boards[0].id;
    return { boards, activeBoardId: validActive };
  } catch {
    return null;
  }
}

/** 将多年度榜单状态写入 IndexedDB */
export async function saveStudioState(
  boards: RankBoard[],
  activeBoardId: string,
): Promise<void> {
  try {
    await Promise.all([
      set(BOARDS_KEY, boards),
      set(ACTIVE_BOARD_KEY, activeBoardId),
    ]);
  } catch {
    // 隐私模式或无 IndexedDB 时静默跳过，避免中断用户交互
  }
}

/** 读取轻量主题偏好（仅存 "dark" | "light" 字符串） */
export function loadTheme(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  try {
    const raw = window.localStorage.getItem(THEME_KEY);
    return raw === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

/** 写入轻量主题偏好 */
export function saveTheme(theme: ThemeMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * 解析并防御性校验导入的 JSON 文件（支持 full-board 或 template-pack），
 * 重新生成榜单 ID 避免覆盖当前已有年度榜单。
 */
export function parseImportedPackage(rawText: string): {
  board: RankBoard;
  packageType: TemplatePackageType;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error("JSON 格式无法解析，请确认文件内容完整。");
  }

  if (!isObject(parsed)) {
    throw new Error("导入内容不是有效的对象结构。");
  }

  if (parsed.schemaVersion !== 1 || !isObject(parsed.board)) {
    throw new Error("不支持的模板格式或 schemaVersion（当前仅支持 v1）。");
  }

  const packageType: TemplatePackageType =
    parsed.type === "template-pack" ? "template-pack" : "full-board";
  const rawBoard = parsed.board;

  if (!Array.isArray(rawBoard.tiers) || rawBoard.tiers.length === 0) {
    throw new Error("榜单缺少有效的档位（tiers）数据。");
  }
  if (!isObject(rawBoard.items)) {
    throw new Error("榜单缺少有效的作品（items）数据。");
  }

  const mode: BoardMode =
    typeof rawBoard.mode === "string" && VALID_MODES.has(rawBoard.mode as BoardMode)
      ? (rawBoard.mode as BoardMode)
      : "movie";
  const aspectRatio: CardAspectRatio =
    typeof rawBoard.aspectRatio === "string" &&
    VALID_RATIOS.has(rawBoard.aspectRatio as CardAspectRatio)
      ? (rawBoard.aspectRatio as CardAspectRatio)
      : mode === "game"
        ? "16:9"
        : mode === "custom"
          ? "1:1"
          : "2:3";

  const idMap = new Map<string, string>();
  const items: Record<string, RankItem> = {};
  const now = new Date().toISOString();

  for (const [oldId, rawItem] of Object.entries(rawBoard.items)) {
    if (!isObject(rawItem) || typeof rawItem.coverUrl !== "string") continue;
    const newId = createId("item");
    idMap.set(oldId, newId);
    items[newId] = {
      id: newId,
      title: typeof rawItem.title === "string" ? rawItem.title : "未命名作品",
      coverUrl: rawItem.coverUrl,
      subtitle: typeof rawItem.subtitle === "string" ? rawItem.subtitle : undefined,
      year: typeof rawItem.year === "number" ? rawItem.year : undefined,
      platform: typeof rawItem.platform === "string" ? rawItem.platform : undefined,
      note: typeof rawItem.note === "string" ? rawItem.note : undefined,
      source:
        typeof rawItem.source === "string"
          ? (rawItem.source as RankItem["source"])
          : "local",
      externalId:
        typeof rawItem.externalId === "string" ? rawItem.externalId : undefined,
      createdAt: typeof rawItem.createdAt === "string" ? rawItem.createdAt : now,
    };
  }

  const usedItemIds = new Set<string>();
  const tiers = rawBoard.tiers.map((rawTier, idx) => {
    const t = isObject(rawTier) ? rawTier : {};
    const mappedIds: string[] = [];
    if (packageType !== "template-pack" && Array.isArray(t.itemIds)) {
      for (const oldId of t.itemIds) {
        if (typeof oldId !== "string") continue;
        const nextId = idMap.get(oldId);
        if (nextId && !usedItemIds.has(nextId)) {
          usedItemIds.add(nextId);
          mappedIds.push(nextId);
        }
      }
    }
    return {
      id: createId("tier"),
      label: typeof t.label === "string" && t.label.trim() ? t.label : `档位 ${idx + 1}`,
      color: typeof t.color === "string" && /^#[0-9a-fA-F]{6}$/.test(t.color) ? t.color : "#64748B",
      itemIds: mappedIds,
    };
  });

  const unrankedIds: string[] = [];
  if (Array.isArray(rawBoard.unrankedIds)) {
    for (const oldId of rawBoard.unrankedIds) {
      if (typeof oldId !== "string") continue;
      const nextId = idMap.get(oldId);
      if (nextId && !usedItemIds.has(nextId)) {
        usedItemIds.add(nextId);
        unrankedIds.push(nextId);
      }
    }
  }
  // 兜底：template-pack 或遗漏的作品全部放入待排池，不丢任何作品
  for (const nextId of Object.keys(items)) {
    if (!usedItemIds.has(nextId)) {
      usedItemIds.add(nextId);
      unrankedIds.push(nextId);
    }
  }

  const year =
    typeof rawBoard.year === "number" && Number.isFinite(rawBoard.year)
      ? rawBoard.year
      : new Date().getFullYear();

  const board: RankBoard = {
    id: createId("board"),
    schemaVersion: 1,
    title:
      typeof rawBoard.title === "string" && rawBoard.title.trim()
        ? rawBoard.title
        : `${year} 导入榜单`,
    subtitle: typeof rawBoard.subtitle === "string" ? rawBoard.subtitle : "",
    year,
    mode,
    aspectRatio,
    showTitles: typeof rawBoard.showTitles === "boolean" ? rawBoard.showTitles : true,
    tierStyle:
      typeof rawBoard.tierStyle === "string" &&
      VALID_TIER_STYLES.has(rawBoard.tierStyle as TierLabelStyle)
        ? (rawBoard.tierStyle as TierLabelStyle)
        : DEFAULT_TIER_STYLE,
    tiers,
    unrankedIds,
    items,
    createdAt: now,
    updatedAt: now,
  };

  return { board, packageType };
}

/** 触发浏览器下载 JSON 文件 */
export function downloadJsonFile(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
