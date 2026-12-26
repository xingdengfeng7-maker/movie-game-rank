import { get, set } from "idb-keyval";
import { z } from "zod";
import type { RankBoard, RankItem, TemplatePackageType, ThemeMode } from "@/types/rank";
import { localCoverUrl } from "@/lib/cover-url";
import { DEFAULT_TIER_STYLE, MODE_PRESETS } from "@/lib/presets";
import { createId } from "@/lib/utils";

const BOARDS_KEY = "mgr_boards_v1";
const ACTIVE_BOARD_KEY = "mgr_active_board_id_v1";
const THEME_KEY = "mgr_theme_v1";

const itemSchema = z.object({
  id: z.string(),
  title: z.string(),
  coverUrl: z.string().transform((raw, ctx) => {
    const src = localCoverUrl(raw);
    if (src) return src;
    ctx.addIssue({ code: "custom", message: "无效的封面地址" });
    return z.NEVER;
  }),
  subtitle: z.string().optional(),
  year: z.number().finite().optional(),
  platform: z.string().optional(),
  note: z.string().optional(),
  source: z.enum(["local", "paste", "tmdb", "steam", "bangumi", "rawg", "demo"]).optional(),
  externalId: z.string().optional(),
  createdAt: z.string(),
});

const packageSchema = z.object({
  schemaVersion: z.literal(1),
  type: z.enum(["full-board", "template-pack"]),
  exportedAt: z.string(),
  board: z.object({
    id: z.string(),
    schemaVersion: z.literal(1),
    title: z.string(),
    subtitle: z.string().default(""),
    year: z.number().finite(),
    mode: z.enum(["movie", "game", "custom"]),
    aspectRatio: z.enum(["2:3", "16:9", "3:4", "1:1"]).optional(),
    showTitles: z.boolean().default(true),
    tierStyle: z.enum(["esports-italic", "cinema-bold", "variety-stroke", "editorial-serif", "emboss-glow"]).default(DEFAULT_TIER_STYLE),
    tiers: z.array(z.object({
      id: z.string(),
      label: z.string(),
      color: z.string().regex(/^#[0-9a-f]{6}$/i),
      itemIds: z.array(z.string()),
    })).min(1),
    items: z.record(z.string().min(1).refine((id) => id !== "__proto__"), itemSchema),
    unrankedIds: z.array(z.string()).default([]),
    createdAt: z.string(),
    updatedAt: z.string(),
  }),
});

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

  const result = packageSchema.safeParse(parsed);
  if (!result.success) {
    const field = result.error.issues[0].path.join(".").slice(0, 100);
    throw new Error(`无效的 v1 榜单文件，请检查 ${field || "JSON 结构"}。`);
  }
  const { type: packageType, board: raw } = result.data;
  const now = new Date().toISOString();
  const items: Record<string, RankItem> = {};
  const remaining = new Map<string, string>();
  for (const [oldId, item] of Object.entries(raw.items)) {
    const id = createId("item");
    remaining.set(oldId, id);
    items[id] = { ...item, id };
  }

  // 只分配一次，忽略悬空和重复引用，未引用的作品也会回到待排池。
  function take(ids: string[]) {
    const mapped: string[] = [];
    for (const oldId of ids) {
      const id = remaining.get(oldId);
      if (id) {
        remaining.delete(oldId);
        mapped.push(id);
      }
    }
    return mapped;
  }
  const tiers = raw.tiers.map((tier, index) => ({
    ...tier,
    id: createId("tier"),
    label: tier.label.trim() || `档位 ${index + 1}`,
    itemIds: packageType === "template-pack" ? [] : take(tier.itemIds),
  }));
  const board: RankBoard = {
    ...raw,
    id: createId("board"),
    aspectRatio: raw.aspectRatio ?? MODE_PRESETS[raw.mode].defaultAspectRatio,
    tiers,
    items,
    unrankedIds: [...take(raw.unrankedIds), ...remaining.values()],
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
