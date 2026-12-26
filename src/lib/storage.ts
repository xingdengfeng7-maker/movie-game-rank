import { createStore, promisifyRequest } from "idb-keyval";
import { createInitialDemoBoards } from "@/lib/demo-data";
import { z } from "zod";
import type { RankBoard, RankItem, TemplatePackageType, ThemeMode } from "@/types/rank";
import { localCoverUrl } from "@/lib/cover-url";
import { DEFAULT_TIER_STYLE, MODE_PRESETS } from "@/lib/presets";
import { createId } from "@/lib/utils";

const BOARDS_KEY = "mgr_boards_v1";
const ACTIVE_BOARD_KEY = "mgr_active_board_id_v1";
const THEME_KEY = "mgr_theme_v1";
const POOL_PREFS_KEY = "mgr_pool_prefs_v1";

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
    tierStyle: z
      .enum(["esports-italic", "cinema-bold", "variety-stroke", "editorial-serif", "emboss-glow"])
      .default(DEFAULT_TIER_STYLE),
    cardDensity: z.enum(["compact", "standard", "comfortable"]).default("compact"),
    isDemo: z.boolean().optional(),
    tiers: z
      .array(
        z.object({
          id: z.string(),
          label: z.string(),
          color: z.string().regex(/^#[0-9a-f]{6}$/i),
          itemIds: z.array(z.string()),
        }),
      )
      .min(1),
    items: z.record(z.string().min(1).refine((id) => id !== "__proto__"), itemSchema),
    unrankedIds: z.array(z.string()).default([]),
    createdAt: z.string(),
    updatedAt: z.string(),
  }),
});

export interface StudioState {
  boards: RankBoard[];
  activeBoardId: string;
  revisions: Map<string, number>;
}

export type LoadStudioResult =
  | { status: "loaded"; state: StudioState }
  | { status: "unavailable"; message: string }
  | { status: "error"; message: string };

export type SaveStudioResult =
  | { ok: true; state: StudioState; changed: boolean }
  | { ok: false; reason: "conflict"; ids: string[]; message: string }
  | { ok: false; reason: "unavailable" | "error"; message: string };

export interface PoolUiPrefs {
  pinned: boolean;
  collapsed: boolean;
}

// 与旧版本共用 idb-keyval 的默认数据库。索引、卡片和当前榜单在一个事务内提交。
const studioStore = createStore("keyval-store", "keyval");
const INDEX_KEY = "mgr_board_index_v2";
const boardKey = (id: string) => "mgr_board_v2:" + id;
const indexSchema = z.array(z.tuple([z.string().min(1), z.number().int().positive()])).min(1);

function readIndex(raw: unknown) {
  const entries = indexSchema.parse(raw);
  const revisions = new Map(entries);
  if (entries.length !== revisions.size) throw new Error("榜单索引重复");
  return revisions;
}

async function transaction<T>(action: (store: IDBObjectStore) => Promise<T>): Promise<T> {
  return studioStore("readwrite", async (store) => {
    const tx = store.transaction;
    const done = promisifyRequest(tx);
    try {
      const result = await action(store);
      await done;
      return result;
    } catch (error) {
      // put 同步抛错时，也必须撤销本次事务前面已经排队的写入。
      try { tx.abort(); } catch { /* 事务可能已被浏览器中止 */ }
      await done.catch(() => undefined);
      throw error;
    }
  });
}

function formatStorageError(error: unknown, fallback: string): string {
  if (error instanceof DOMException) {
    if (error.name === "QuotaExceededError") {
      return "浏览器本地存储空间已满，请先导出 JSON 备份并清理部分大容量封面。";
    }
    if (error.name === "SecurityError" || error.name === "InvalidStateError") {
      return "当前浏览器环境禁止访问本地 IndexedDB 存储（可能处于隐私模式）。";
    }
  }
  return error instanceof Error && error.message ? `${fallback}（${error.message}）` : fallback;
}

/** 原子初始化或迁移。损坏的索引、缺失的记录及读取异常均不得触发示例覆盖。 */
export async function loadStudioState(known?: StudioState): Promise<LoadStudioResult> {
  try {
    if (!window.indexedDB) return { status: "unavailable", message: "浏览器不支持本地存储。" };
    const state = await transaction(async (store) => {
      const cached = new Map(known?.boards.map((board) => [board.id, board]));
      const raw = await promisifyRequest(store.get(INDEX_KEY));
      const active = await promisifyRequest<string>(store.get(ACTIVE_BOARD_KEY));
      let boards: RankBoard[];
      let revisions: Map<string, number>;
      if (raw === undefined) {
        const legacy = await promisifyRequest<RankBoard[] | undefined>(store.get(BOARDS_KEY));
        if (legacy === undefined && active !== undefined) throw new Error("缺少榜单索引");
        boards = legacy === undefined ? createInitialDemoBoards() : legacy;
        if (!Array.isArray(boards) || !boards.length) throw new Error("旧存档结构异常");
        revisions = new Map(boards.map((board) => [board.id, 1]));
        if (revisions.size !== boards.length) throw new Error("旧存档含重复榜单");
      } else {
        revisions = readIndex(raw);
        boards = await Promise.all(Array.from(revisions, ([id, revision]) => {
          const board = cached.get(id);
          // 未修改的榜单沿用对象引用，保留各自的撤销栈，也无需重新读取图片。
          if (board && known?.revisions.get(id) === revision) return board;
          return promisifyRequest<RankBoard>(store.get(boardKey(id)));
        }));
      }
      const ids = [...revisions.keys()];
      for (const [i, board] of boards.entries()) {
        if (board && cached.get(ids[i]) === board) continue;
        if (!board?.id || board.id !== ids[i] || !packageSchema.shape.board.safeParse(board).success) {
          throw new Error("榜单记录缺失或格式异常");
        }
      }
      const activeBoardId = revisions.has(active) ? active : ids[0];
      if (raw === undefined) {
        for (const board of boards) store.put(board, boardKey(board.id));
        store.put([...revisions], INDEX_KEY);
        store.put(activeBoardId, ACTIVE_BOARD_KEY);
        store.delete(BOARDS_KEY);
      }
      return { boards, activeBoardId, revisions };
    });
    return { status: "loaded", state };
  } catch (error) {
    return { status: "error", message: formatStorageError(error, "无法读取浏览器本地存档，已暂停写入。") };
  }
}

/** 只提交本页相对上次成功快照的变化，未编辑的其他榜单绝不回写。 */
export async function saveStudioState(
  base: StudioState,
  boards: RankBoard[],
  activeBoardId: string,
): Promise<SaveStudioResult> {
  const previous = new Map(base.boards.map((b) => [b.id, b]));
  const current = new Map(boards.map((b) => [b.id, b]));
  const edits = boards.filter((b) => b !== previous.get(b.id));
  const removed = base.boards.filter((b) => !current.has(b.id));
  try {
    return await transaction<SaveStudioResult>(async (store) => {
      const disk = readIndex(await promisifyRequest(store.get(INDEX_KEY)));
      const conflicts = [...edits, ...removed].filter(({ id }) =>
        disk.get(id) !== base.revisions.get(id) && (current.has(id) || disk.has(id)),
      );
      if (conflicts.length) {
        return {
          ok: false, reason: "conflict", ids: conflicts.map((b) => b.id),
          message: "其他标签页已修改或删除同一榜单。本页修改可另存副本，冲突的删除将取消。",
        };
      }

      const revisions = new Map(base.revisions);
      for (const { id } of removed) {
        disk.delete(id);
        revisions.delete(id);
        store.delete(boardKey(id));
      }
      for (const board of edits) {
        const version = (disk.get(board.id) ?? 0) + 1;
        disk.set(board.id, version);
        revisions.set(board.id, version);
        store.put(board, boardKey(board.id));
      }
      if (!disk.size) throw new Error("请保留至少一份榜单，重新载入后再试。");
      const changed = edits.length + removed.length > 0;
      if (changed) store.put([...disk], INDEX_KEY);
      if (disk.has(activeBoardId) && (activeBoardId !== base.activeBoardId || removed.length > 0)) {
        store.put(activeBoardId, ACTIVE_BOARD_KEY);
      }
      return { ok: true, state: { boards, activeBoardId, revisions }, changed };
    });
  } catch (error) {
    return { ok: false, reason: "error", message: formatStorageError(error, "保存到本机失败，请重试或导出备份。") };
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

/** 读取轻量待排池停靠偏好（仅存布尔标记） */
export function loadPoolPrefs(): PoolUiPrefs {
  if (typeof window === "undefined") return { pinned: true, collapsed: false };
  try {
    const raw = window.localStorage.getItem(POOL_PREFS_KEY);
    if (!raw) return { pinned: true, collapsed: false };
    const parsed = JSON.parse(raw) as Partial<PoolUiPrefs>;
    return {
      pinned: typeof parsed.pinned === "boolean" ? parsed.pinned : true,
      collapsed: typeof parsed.collapsed === "boolean" ? parsed.collapsed : false,
    };
  } catch {
    return { pinned: true, collapsed: false };
  }
}

/** 写入轻量待排池停靠偏好 */
export function savePoolPrefs(prefs: PoolUiPrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(POOL_PREFS_KEY, JSON.stringify(prefs));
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
    cardDensity: raw.cardDensity ?? "compact",
    isDemo: false,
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
