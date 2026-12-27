"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCorners,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import {
  CheckCircle2,
  Info,
  Layers,
  Palette,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import type {
  BoardMode,
  CardAspectRatio,
  CardDensity,
  RankBoard,
  RankItem,
  TemplateExportOptions,
  ThemeMode,
  TierLabelStyle,
  TierRow,
} from "@/types/rank";
import {
  DEFAULT_TIER_STYLE,
  MODE_PRESETS,
  TIER_COLOR_PALETTE,
  buildTemplatePackage,
  createBoard,
  getCurrentYear,
} from "@/lib/presets";
import {
  createDemoCardsForMode,
  createTextPosterCover,
} from "@/lib/demo-data";
import {
  compressImageFileToDataUrl,
  extractTitleFromFilename,
} from "@/lib/image";
import {
  downloadJsonFile,
  loadPoolPrefs,
  loadTheme,
  parseImportedPackage,
  savePoolPrefs,
  saveTheme,
} from "@/lib/storage";
import {
  DEFAULT_EXPORT_CONFIG,
  type ExportConfig,
} from "@/types/export";
import { createBoardPngExporter } from "@/lib/export-image";
import {
  isDefaultExportConfig,
  loadExportPrefs,
  resetExportPrefs,
  saveExportPrefs,
} from "@/lib/export-prefs";
import { cn, createId } from "@/lib/utils";
import { useStudioPersistence } from "./useStudioPersistence";
import { searchKey, SearchModal } from "./SearchModal";
import { TopToolbar } from "@/components/TopToolbar";
import { TierRowCard } from "@/components/TierRowCard";
import { UnrankedPool } from "@/components/UnrankedPool";
import { BoardManagerModal } from "@/components/BoardManagerModal";
import { ItemEditModal } from "@/components/ItemEditModal";
import { TemplateExportModal } from "@/components/TemplateExportModal";
import { ExportPreviewModal } from "@/components/ExportPreviewModal";
import { AppearancePanel } from "@/components/AppearancePanel";
import { FloatingMenu } from "@/components/FloatingMenu";
import { WorkCardBody } from "@/components/WorkCard";

interface ToastMessage {
  id: string;
  text: string;
  tone: "success" | "info" | "error";
}

function findContainerOfItem(board: RankBoard, id: string): string | null {
  if (id === "unranked") return "unranked";
  if (board.tiers.some((t) => t.id === id)) return id;
  if (board.unrankedIds.includes(id)) return "unranked";
  const matchedTier = board.tiers.find((t) => t.itemIds.includes(id));
  return matchedTier ? matchedTier.id : null;
}

function getContainerItems(board: RankBoard, containerId: string): string[] {
  if (containerId === "unranked") return board.unrankedIds;
  return board.tiers.find((t) => t.id === containerId)?.itemIds ?? [];
}

function setContainerItems(
  board: RankBoard,
  containerId: string,
  nextIds: string[],
): RankBoard {
  if (containerId === "unranked") {
    return {
      ...board,
      unrankedIds: nextIds,
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    ...board,
    tiers: board.tiers.map((t) =>
      t.id === containerId ? { ...t, itemIds: nextIds } : t,
    ),
    updatedAt: new Date().toISOString(),
  };
}

function moveCard(board: RankBoard, id: string, target: string): RankBoard {
  const from = findContainerOfItem(board, id);
  const to = findContainerOfItem(board, target);
  if (!from || !to || id === target) return board;
  const source = getContainerItems(board, from);
  const dest = getContainerItems(board, to);
  const index = dest.indexOf(target);
  if (from === to) {
    if (index < 0) return board;
    return setContainerItems(board, from, arrayMove(source, source.indexOf(id), index));
  }
  const next = [...dest];
  next.splice(index < 0 ? dest.length : index, 0, id);
  const removed = setContainerItems(board, from, source.filter((item) => item !== id));
  return setContainerItems(removed, to, next);
}

/** 指针优先 -> 矩形相交 -> 最近角点，保证空档位和换行卡片都能稳稳命中 */
const studioCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) {
    return pointerCollisions;
  }
  const rectCollisions = rectIntersection(args);
  if (rectCollisions.length > 0) {
    return rectCollisions;
  }
  return closestCorners(args);
};

export function RankStudio() {
  const {
    boards, setBoards, activeBoardId, setActiveBoardId, updateActiveBoard, step,
    canUndo, canRedo, hydrated, saveStatus, saveError, retry, retryLabel,
  } = useStudioPersistence();

  const [searchOpen, setSearchOpen] = useState(false);
  const [dragTarget, setDragTarget] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>("dark");

  const [poolPinned, setPoolPinned] = useState(true);
  const [poolCollapsed, setPoolCollapsed] = useState(false);
  const [mobilePoolOpen, setMobilePoolOpen] = useState(false);
  const [mobileAppearanceOpen, setMobileAppearanceOpen] = useState(false);

  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [dragFromDock, setDragFromDock] = useState(false);
  const [boardManagerOpen, setBoardManagerOpen] = useState(false);
  // 以用户打开分享面板时看到的数据为准，避免更早发起的异步传图随后混入模板。
  const [templateSnapshot, setTemplateSnapshot] = useState<RankBoard | null>(null);
  const templateExportOpen = templateSnapshot !== null;
  const [exportPreviewOpen, setExportPreviewOpen] = useState(false);
  const [exportConfig, setExportConfig] = useState<ExportConfig>(DEFAULT_EXPORT_CONFIG);
  const [exportError, setExportError] = useState("");
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [editingSubtitle, setEditingSubtitle] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const poolRef = useRef<HTMLElement>(null);
  const menuTrigger = useRef<HTMLButtonElement | null>(null);
  const studioRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const mobileAppearanceBtnRef = useRef<HTMLButtonElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (text: string, tone: ToastMessage["tone"] = "success") => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast({ id: createId("toast"), text, tone });
      toastTimerRef.current = setTimeout(() => setToast(null), 2800);
    },
    [],
  );

  useEffect(() => {
    const initialTheme = loadTheme();
    setTheme(initialTheme);
    document.documentElement.classList.toggle("dark", initialTheme === "dark");

    const poolPrefs = loadPoolPrefs();
    setPoolPinned(poolPrefs.pinned);
    setPoolCollapsed(poolPrefs.collapsed);
    setExportConfig(loadExportPrefs());

    const mq = window.matchMedia("(min-width: 768px)");
    const onMqChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setMobilePoolOpen(false);
        setMobileAppearanceOpen(false);
      }
    };
    mq.addEventListener("change", onMqChange);
    return () => mq.removeEventListener("change", onMqChange);
  }, []);

  // 同步深浅色主题
  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.classList.toggle("dark", theme === "dark");
    saveTheme(theme);
  }, [theme, hydrated]);

  // 同步待排池停靠偏好
  useEffect(() => {
    if (!hydrated) return;
    savePoolPrefs({ pinned: poolPinned, collapsed: poolCollapsed });
  }, [poolPinned, poolCollapsed, hydrated]);

  useLayoutEffect(() => {
    const pool = poolRef.current;
    const root = studioRef.current;
    if (!pool || !root) return;
    const measure = () => {
      const height = getComputedStyle(pool).position === "fixed" ? pool.offsetHeight : 0;
      root.style.setProperty("--pool-height", height + "px");
    };
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(pool);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--pool-height");
    };
  }, [hydrated, poolPinned, mobilePoolOpen]);

  const savedBoard = boards.find((b) => b.id === activeBoardId) ?? boards[0];
  const activeBoard = useMemo(
    () =>
      savedBoard && activeDragId && dragTarget
        ? moveCard(savedBoard, activeDragId, dragTarget)
        : savedBoard,
    [savedBoard, activeDragId, dragTarget],
  );

  useLayoutEffect(() => {
    if (!exportPreviewOpen && !templateExportOpen && !isExporting && menuTrigger.current) {
      menuTrigger.current.focus({ preventScroll: true });
      menuTrigger.current = null;
    }
  }, [exportPreviewOpen, templateExportOpen, isExporting]);

  const closeExportPreview = useCallback(() => {
    setExportPreviewOpen(false);
    setExportError("");
  }, []);

  const shortcutsBlocked = Boolean(
    boardManagerOpen || templateExportOpen || exportPreviewOpen || editingItemId ||
    searchOpen || activeDragId || isExporting || mobileAppearanceOpen
  );

  // 全局撤销/重做快捷键
  useEffect(() => {
    if (shortcutsBlocked) return;
    function handleKey(e: KeyboardEvent) {
      if (document.querySelector('[role="dialog"], dialog[open]')) return;
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.isComposing || e.defaultPrevented) {
        return;
      }
      if (
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable || e.target.closest("input,textarea,select"))
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      e.preventDefault();
      step(key === "y" || e.shiftKey ? "future" : "past");
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [step, shortcutsBlocked]);

  // 批量导入图片到待排池
  const handleUploadFiles = useCallback(
    async (files: FileList | File[]) => {
      const imageFiles = Array.from(files).filter((f) =>
        f.type.startsWith("image/"),
      );
      if (imageFiles.length === 0) {
        showToast("未检测到图片文件，请选择 PNG / JPG / WebP 等格式。", "info");
        return;
      }

      const newItems: RankItem[] = [];
      for (const file of imageFiles) {
        try {
          const coverUrl = await compressImageFileToDataUrl(file);
          newItems.push({
            id: createId("item"),
            title: extractTitleFromFilename(file.name),
            coverUrl,
            source: "local",
            createdAt: new Date().toISOString(),
          });
        } catch {
          // 单张失败不中断其余批量上传
        }
      }

      if (newItems.length === 0) {
        showToast("图片读取失败，请重试。", "error");
        return;
      }

      updateActiveBoard((board) => {
        const nextItems = { ...board.items };
        const nextIds = [...board.unrankedIds];
        for (const item of newItems) {
          nextItems[item.id] = item;
          nextIds.push(item.id);
        }
        return {
          ...board,
          isDemo: false,
          items: nextItems,
          unrankedIds: nextIds,
          updatedAt: new Date().toISOString(),
        };
      });

      showToast(`已导入 ${newItems.length} 张作品卡片到待排池`);
    },
    [showToast, updateActiveBoard],
  );

  // 全局监听 Ctrl+V 粘贴剪贴板图片
  useLayoutEffect(() => {
    if (!hydrated || shortcutsBlocked) return;
    let cancelled = false;
    const hasDialog = () => document.querySelector('[role="dialog"], dialog[open]');
    const handlePaste = async (e: ClipboardEvent) => {
      if (e.defaultPrevented || hasDialog()) return;
      if (e.target instanceof HTMLElement &&
        (e.target.isContentEditable || e.target.closest("input,textarea,select"))) return;
      const clipboardItems = Array.from(e.clipboardData?.items ?? []);
      const imageItem = clipboardItems.find((item) =>
        item.type.startsWith("image/"),
      );
      if (!imageItem) return;

      const file = imageItem.getAsFile();
      if (!file) return;
      e.preventDefault();

      try {
        const coverUrl = await compressImageFileToDataUrl(file);
        if (cancelled || hasDialog()) return;
        const newCard: RankItem = {
          id: createId("item"),
          title: `粘贴作品 ${new Date().toLocaleTimeString("zh-CN", {
            hour: "2-digit",
            minute: "2-digit",
          })}`,
          coverUrl,
          source: "paste",
          createdAt: new Date().toISOString(),
        };
        updateActiveBoard((board) => ({
          ...board,
          isDemo: false,
          items: { ...board.items, [newCard.id]: newCard },
          unrankedIds: [...board.unrankedIds, newCard.id],
          updatedAt: new Date().toISOString(),
        }));
        showToast("已从剪贴板粘贴图片到待排池");
      } catch {
        if (cancelled || hasDialog()) return;
        showToast("粘贴图片失败，请重试。", "error");
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => {
      cancelled = true;
      window.removeEventListener("paste", handlePaste);
    };
  }, [hydrated, activeBoardId, shortcutsBlocked, showToast, updateActiveBoard]);

  // @dnd-kit 传感器：长按防误触，保证移动端正常上下滑动页面
  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 220, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // WebKit 快速松手时最后一次碰撞检测可能还停在上一档。按松手位置命中，
  // 同档排序时扣除 dnd-kit 为预览排序施加的位移。
  const mouseDrop = useRef<string | null>(null);
  const captureDrop = (event: React.MouseEvent) => {
    if (!activeDragId) return;
    const lane = document.elementsFromPoint(event.clientX, event.clientY)
      .find(el => el.matches("[data-export-items], [data-pool-pinned]"));
    if (!lane) return;
    const container = lane.closest<HTMLElement>("[data-tier-id]")?.dataset.tierId ?? "unranked";
    mouseDrop.current = container;
    for (const card of lane.querySelectorAll<HTMLElement>("[data-item-id]")) {
      const rect = card.getBoundingClientRect();
      const transform = getComputedStyle(card).transform;
      const matrix = new DOMMatrixReadOnly(transform === "none" ? undefined : transform);
      const x = event.clientX - rect.left + matrix.e;
      const y = event.clientY - rect.top + matrix.f;
      if (x >= 0 && x < card.offsetWidth && y >= 0 && y < card.offsetHeight) {
        mouseDrop.current = card.dataset.itemId ?? container;
        break;
      }
    }
  };

  const handleDragStart = useCallback((event: DragStartEvent) => {
    mouseDrop.current = null;
    setActiveDragId(String(event.active.id));
    setDragFromDock(event.active.data.current?.variant === "pool-dock");
  }, []);

  const handleDragOver = (event: DragOverEvent) => {
    if (!event.over || !activeBoard) return;
    const id = String(event.active.id);
    const over = String(event.over.id);
    if (findContainerOfItem(activeBoard, id) !== findContainerOfItem(activeBoard, over)) {
      setDragTarget(
        findContainerOfItem(savedBoard, id) === findContainerOfItem(savedBoard, over)
          ? null
          : over,
      );
    }
  };

  const cancelDrag = () => {
    setActiveDragId(null);
    setDragTarget(null);
    setDragFromDock(false);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    cancelDrag();
    const over = mouseDrop.current ?? event.over?.id;
    if (!over) return;
    const id = String(event.active.id);
    const target = over === id ? dragTarget : String(over);
    if (target) updateActiveBoard((board) => moveCard(board, id, target));
  };

  // 档位操作
  const handleUpdateTier = useCallback(
    (tierId: string, patch: Partial<Pick<TierRow, "label" | "color">>) => {
      updateActiveBoard((board) => ({
        ...board,
        tiers: board.tiers.map((t) =>
          t.id === tierId ? { ...t, ...patch } : t,
        ),
        updatedAt: new Date().toISOString(),
      }));
    },
    [updateActiveBoard],
  );

  const handleMoveTier = useCallback(
    (tierId: string, direction: "up" | "down") => {
      updateActiveBoard((board) => {
        const index = board.tiers.findIndex((t) => t.id === tierId);
        if (index < 0) return board;
        const target = direction === "up" ? index - 1 : index + 1;
        if (target < 0 || target >= board.tiers.length) return board;
        return {
          ...board,
          tiers: arrayMove(board.tiers, index, target),
          updatedAt: new Date().toISOString(),
        };
      });
    },
    [updateActiveBoard],
  );

  const handleDeleteTier = useCallback(
    (tierId: string) => {
      updateActiveBoard((board) => {
        if (board.tiers.length <= 1) return board;
        const removed = board.tiers.find((t) => t.id === tierId);
        const nextUnranked = removed
          ? [...board.unrankedIds, ...removed.itemIds]
          : board.unrankedIds;
        return {
          ...board,
          tiers: board.tiers.filter((t) => t.id !== tierId),
          unrankedIds: nextUnranked,
          updatedAt: new Date().toISOString(),
        };
      });
      showToast("已删除该档位，其中的作品已安全退回待排池", "info");
    },
    [showToast, updateActiveBoard],
  );

  const handleAddTier = useCallback(() => {
    updateActiveBoard((board) => {
      const nextColor =
        TIER_COLOR_PALETTE[board.tiers.length % TIER_COLOR_PALETTE.length];
      return {
        ...board,
        tiers: [
          ...board.tiers,
          {
            id: createId("tier"),
            label: "新档位",
            color: nextColor,
            itemIds: [],
          },
        ],
        updatedAt: new Date().toISOString(),
      };
    });
  }, [updateActiveBoard]);

  // 卡片操作
  const handleReturnToPool = useCallback(
    (itemId: string) => {
      updateActiveBoard((board) => {
        const nextTiers = board.tiers.map((t) => ({
          ...t,
          itemIds: t.itemIds.filter((id) => id !== itemId),
        }));
        const nextUnranked = board.unrankedIds.includes(itemId)
          ? board.unrankedIds
          : [...board.unrankedIds, itemId];
        return {
          ...board,
          tiers: nextTiers,
          unrankedIds: nextUnranked,
          updatedAt: new Date().toISOString(),
        };
      });
    },
    [updateActiveBoard],
  );

  const handleRemoveItem = useCallback(
    (itemId: string) => {
      updateActiveBoard((board) => {
        const nextItems = { ...board.items };
        delete nextItems[itemId];
        return {
          ...board,
          items: nextItems,
          unrankedIds: board.unrankedIds.filter((id) => id !== itemId),
          tiers: board.tiers.map((t) => ({
            ...t,
            itemIds: t.itemIds.filter((id) => id !== itemId),
          })),
          updatedAt: new Date().toISOString(),
        };
      });
    },
    [updateActiveBoard],
  );

  const handleSaveItem = useCallback(
    (itemId: string, patch: Partial<RankItem>, moveToContainerId?: string) => {
      updateActiveBoard((board) => {
        const existing = board.items[itemId];
        if (!existing) return board;
        let nextBoard: RankBoard = {
          ...board,
          isDemo: false,
          items: {
            ...board.items,
            [itemId]: { ...existing, ...patch },
          },
          updatedAt: new Date().toISOString(),
        };

        if (moveToContainerId) {
          const fromId = findContainerOfItem(nextBoard, itemId);
          if (fromId && fromId !== moveToContainerId) {
            const fromItems = getContainerItems(nextBoard, fromId).filter(
              (id) => id !== itemId,
            );
            nextBoard = setContainerItems(nextBoard, fromId, fromItems);
            const toItems = [
              ...getContainerItems(nextBoard, moveToContainerId).filter(
                (id) => id !== itemId,
              ),
              itemId,
            ];
            nextBoard = setContainerItems(nextBoard, moveToContainerId, toItems);
          }
        }
        return nextBoard;
      });
      showToast("作品信息已更新");
    },
    [showToast, updateActiveBoard],
  );

  const handleAddSearchResult = (item: RankItem) => {
    updateActiveBoard((board) => ({
      ...board,
      isDemo: false,
      items: { ...board.items, [item.id]: item },
      unrankedIds: [...board.unrankedIds, item.id],
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleCreateManualCard = useCallback(
    (title: string) => {
      if (!activeBoard) return;
      const newItem: RankItem = {
        id: createId("item"),
        title,
        year: activeBoard.year,
        coverUrl: createTextPosterCover(
          title,
          "",
          activeBoard.year,
          activeBoard.mode,
        ),
        source: "local",
        createdAt: new Date().toISOString(),
      };
      updateActiveBoard((board) => ({
        ...board,
        isDemo: false,
        items: { ...board.items, [newItem.id]: newItem },
        unrankedIds: [...board.unrankedIds, newItem.id],
        updatedAt: new Date().toISOString(),
      }));
      showToast(`已创建卡片「${title}」`);
    },
    [activeBoard, showToast, updateActiveBoard],
  );

  const handleLoadDemoCards = useCallback(() => {
    if (!activeBoard) return;
    const demos = createDemoCardsForMode(activeBoard.mode, activeBoard.year);
    updateActiveBoard((board) => {
      const nextItems = { ...board.items };
      const nextIds = [...board.unrankedIds];
      for (const item of demos) {
        nextItems[item.id] = item;
        nextIds.push(item.id);
      }
      return {
        ...board,
        items: nextItems,
        unrankedIds: nextIds,
        updatedAt: new Date().toISOString(),
      };
    });
    showToast(`已载入 ${demos.length} 张${MODE_PRESETS[activeBoard.mode].shortLabel}示例卡片`);
  }, [activeBoard, showToast, updateActiveBoard]);

  const handleClearPool = useCallback(() => {
    if (!activeBoard) return;
    const count = activeBoard.unrankedIds.length;
    updateActiveBoard((board) => {
      const nextItems = { ...board.items };
      for (const id of board.unrankedIds) {
        delete nextItems[id];
      }
      return {
        ...board,
        items: nextItems,
        unrankedIds: [],
        updatedAt: new Date().toISOString(),
      };
    });
    showToast(`已删除待排池中的 ${count} 项作品（可按 Ctrl+Z 撤销）`, "info");
  }, [activeBoard, showToast, updateActiveBoard]);

  const handleClearRankedToPool = useCallback(() => {
    if (!activeBoard) return;
    const rankedIds = activeBoard.tiers.flatMap((tier) =>
      tier.itemIds.filter((id) => Boolean(activeBoard.items[id])),
    );
    if (rankedIds.length === 0) return;

    updateActiveBoard((board) => {
      const seen = new Set(board.unrankedIds);
      const collected: string[] = [];
      for (const tier of board.tiers) {
        for (const id of tier.itemIds) {
          if (board.items[id] && !seen.has(id)) {
            seen.add(id);
            collected.push(id);
          }
        }
      }
      if (collected.length === 0) return board;
      return {
        ...board,
        tiers: board.tiers.map((tier) => ({ ...tier, itemIds: [] })),
        unrankedIds: [...collected, ...board.unrankedIds],
        updatedAt: new Date().toISOString(),
      };
    });

    showToast(`已将 ${rankedIds.length} 项作品退回待排池（可按 Ctrl+Z 撤销）`, "info");
  }, [activeBoard, showToast, updateActiveBoard]);

  const handleCreateBoard = useCallback(
    (mode: BoardMode, year: number) => {
      const created = createBoard(mode, year);
      setBoards((prev) => [created, ...prev]);
      setActiveBoardId(created.id);
      showToast(`已创建空白榜单「${created.title}」`);
    },
    [setBoards, setActiveBoardId, showToast],
  );

  const handleDuplicateBoard = useCallback(
    (boardId: string) => {
      const source = boards.find((b) => b.id === boardId);
      if (!source) return;
      const cloned: RankBoard = JSON.parse(JSON.stringify(source));
      cloned.id = createId("board");
      cloned.isDemo = false;
      cloned.title = `${source.title} (副本)`;
      cloned.createdAt = new Date().toISOString();
      cloned.updatedAt = cloned.createdAt;
      setBoards((prev) => [cloned, ...prev]);
      setActiveBoardId(cloned.id);
      showToast("已复制榜单副本");
    },
    [boards, setBoards, setActiveBoardId, showToast],
  );

  const handleDeleteBoard = useCallback(
    (boardId: string) => {
      if (boards.length <= 1) return;
      const next = boards.filter((b) => b.id !== boardId);
      if (activeBoardId === boardId) setActiveBoardId(next[0].id);
      setBoards((prev) => prev.filter((b) => b.id !== boardId));
      showToast("已删除榜单", "info");
    },
    [activeBoardId, boards, setBoards, setActiveBoardId, showToast],
  );

  // 导出 PNG / JSON 与导入 JSON
  const handleChangeExportConfig = useCallback((next: ExportConfig) => {
    setExportConfig(next);
    setExportError("");
    saveExportPrefs(next);
  }, []);

  const handleResetExportConfig = useCallback(() => {
    const fresh = resetExportPrefs();
    setExportConfig(fresh);
    setExportError("");
    showToast("已恢复默认导出设置", "info");
  }, [showToast]);

  const pngExporter = useMemo(
    () => createBoardPngExporter(activeBoard, exportConfig, theme),
    [activeBoard, exportConfig, theme],
  );
  useEffect(() => {
    document.addEventListener("visibilitychange", pngExporter.clear);
    return () => {
      document.removeEventListener("visibilitychange", pngExporter.clear);
      pngExporter.clear();
    };
  }, [pngExporter]);

  const handleExportPng = useCallback(async (fromPreview: boolean) => {
    const element = exportRef.current;
    if (!element || !activeBoard || isExporting) return;
    setIsExporting(true);
    setExportError("");
    try {
      const result = await pngExporter.download(fromPreview ? null : element);
      showToast(
        result.downgraded
          ? `已导出高清图（${result.width}×${result.height}，已安全调整为 ${result.effectiveScale}x）`
          : `已导出高清图：${result.width}×${result.height} px`,
      );
    } catch (err) {
      const msg = err instanceof Error && err.message
        ? err.message
        : "导出 PNG 失败，请检查封面或减小榜单尺寸重试。";
      if (fromPreview) setExportError(msg);
      showToast(msg, "error");
    } finally {
      setIsExporting(false);
    }
  }, [activeBoard, isExporting, showToast, pngExporter]);

  const handleExportJsonFull = useCallback(() => {
    if (!activeBoard) return;
    const pkg = buildTemplatePackage(activeBoard, "full-board");
    downloadJsonFile(pkg, `${activeBoard.year}-${activeBoard.mode}-backup.json`);
    showToast("已导出完整备份 JSON（保留全部排名与备注）");
  }, [activeBoard, showToast]);

  const handleExportJsonTemplate = useCallback(
    (options: TemplateExportOptions) => {
      if (!templateSnapshot) return;
      const pkg = buildTemplatePackage(templateSnapshot, "template-pack", options);
      downloadJsonFile(pkg, `${templateSnapshot.year}-${templateSnapshot.mode}-template.json`);
      showToast("已导出待排模板包 JSON（未改动当前榜单）");
    },
    [templateSnapshot, showToast],
  );

  const handleImportJsonFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const { board, packageType } = parseImportedPackage(text);
        setBoards((prev) => [board, ...prev]);
        setActiveBoardId(board.id);
        showToast(
          packageType === "template-pack"
            ? `已导入模板包「${board.title}」，全部作品已放入待排池`
            : `已导入完整榜单「${board.title}」`,
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : "导入 JSON 失败";
        showToast(message, "error");
      }
    },
    [setBoards, setActiveBoardId, showToast],
  );

  const existingSearchKeys = useMemo(() => {
    const keys = new Set<string>();
    if (!activeBoard) return keys;
    for (const item of Object.values(activeBoard.items)) {
      if (item.externalId && item.source) keys.add(searchKey(item.source, item.externalId));
    }
    return keys;
  }, [activeBoard]);

  if (!hydrated || !activeBoard) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-muted">
        正在载入你的影游排行档案…
      </div>
    );
  }

  const unrankedItems = activeBoard.unrankedIds
    .map((id) => activeBoard.items[id])
    .filter((item): item is RankItem => Boolean(item));

  const rankedCount = activeBoard.tiers.reduce(
    (sum, tier) => sum + tier.itemIds.length,
    0,
  );
  const totalCount = Object.keys(activeBoard.items).length;
  const progressPercent = totalCount > 0 ? Math.round((rankedCount / totalCount) * 100) : 0;

  const activeDragItem = activeDragId ? activeBoard.items[activeDragId] : null;
  const editingItem = editingItemId ? activeBoard.items[editingItemId] : null;
  const editingContainerId = editingItemId
    ? findContainerOfItem(activeBoard, editingItemId)
    : null;
  const currentTierStyle: TierLabelStyle =
    activeBoard.tierStyle ?? DEFAULT_TIER_STYLE;
  const currentDensity: CardDensity = activeBoard.cardDensity ?? "compact";

  return (
    <div
      ref={studioRef}
      data-studio-root
      onMouseUpCapture={captureDrop}
      className="min-h-screen overflow-x-clip bg-canvas text-foreground transition-colors"
    >
      <TopToolbar
        board={activeBoard}
        boardCount={boards.length}
        rankedCount={rankedCount}
        theme={theme}
        isExporting={isExporting}
        canUndo={canUndo}
        canRedo={canRedo}
        isDragging={!!activeDragId}
        saveStatus={saveStatus}
        saveError={saveError}
        onOpenBoardManager={() => setBoardManagerOpen(true)}
        onOpenSearch={() => setSearchOpen(true)}
        onChangeAspectRatio={(ratio: CardAspectRatio) =>
          updateActiveBoard((b) =>
            b.aspectRatio === ratio
              ? b
              : { ...b, aspectRatio: ratio, updatedAt: new Date().toISOString() },
          )
        }
        onChangeTierStyle={(style: TierLabelStyle) =>
          updateActiveBoard((b) =>
            b.tierStyle === style
              ? b
              : { ...b, tierStyle: style, updatedAt: new Date().toISOString() },
          )
        }
        onChangeDensity={(density: CardDensity) =>
          updateActiveBoard((b) =>
            b.cardDensity === density
              ? b
              : { ...b, cardDensity: density, updatedAt: new Date().toISOString() },
          )
        }
        onToggleShowTitles={() =>
          updateActiveBoard((b) => ({
            ...b,
            showTitles: !b.showTitles,
            updatedAt: new Date().toISOString(),
          }))
        }
        onChangeTheme={(nextTheme) => setTheme(nextTheme)}
        onUndo={() => step("past")}
        onRedo={() => step("future")}
        onClearRankedToPool={handleClearRankedToPool}
        onExportPng={() => void handleExportPng(false)}
        onOpenExportPreview={(trigger) => {
          menuTrigger.current = trigger;
          setExportError("");
          setExportPreviewOpen(true);
        }}
        onResetExportPrefs={handleResetExportConfig}
        hasCustomExportPrefs={!isDefaultExportConfig(exportConfig)}
        onExportJsonFull={handleExportJsonFull}
        onExportJsonTemplate={(trigger) => {
          menuTrigger.current = trigger;
          setTemplateSnapshot(activeBoard);
        }}
        onImportJsonFile={(file) => void handleImportJsonFile(file)}
        onRetrySave={retry}
        retryLabel={retryLabel}
      />

      <main
        className={cn(
          "mx-auto max-w-[1440px] px-3 pt-3 sm:px-5 sm:pt-4",
          "pb-24 md:pb-[calc(var(--pool-height,0px)+24px)]",
        )}
      >
        {/* 示例榜单轻提示条（导出时自动隐藏） */}
        {activeBoard.isDemo ? (
          <div
            data-export-ignore="true"
            className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-border bg-surface/80 px-3 py-1.5 text-[11px] text-muted"
          >
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" />
              <span className="truncate sm:hidden">示例榜单，可体验拖拽</span>
              <span className="hidden truncate sm:inline">
                当前展示的是原创本地示例榜单，可直接拖动体验或一键新建空白榜单。
              </span>
            </span>
            <button
              type="button"
              onClick={() => handleCreateBoard(activeBoard.mode, getCurrentYear())}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-foreground px-2.5 py-1 text-[11px] font-semibold text-canvas hover:opacity-90"
            >
              <Plus className="h-3 w-3" />
              开始我的榜单
            </button>
          </div>
        ) : null}

        <DndContext
          id="rank-studio-dnd"
          sensors={sensors}
          collisionDetection={studioCollisionDetection}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={cancelDrag}
        >
          {/* 可导出的净版榜单主体 */}
          <div ref={exportRef} className="rounded-2xl bg-canvas p-0.5 sm:p-1.5">
            <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-lg shadow-black/10 dark:shadow-black/30">
              {/* 榜单头部：移动端上下堆叠确保标题充分利用宽度，桌面端左右分布 */}
              <div className="flex flex-col gap-2.5 border-b border-border px-4 py-3.5 sm:flex-row sm:items-end sm:justify-between sm:gap-4 sm:px-6 sm:py-4">
                <div className="min-w-0 flex-1">
                  {editingTitle ? (
                    <input
                      type="text"
                      autoFocus
                      defaultValue={activeBoard.title}
                      onBlur={(e) => {
                        const value = e.currentTarget.value;
                        if (value !== activeBoard.title) {
                          updateActiveBoard((b) => ({
                            ...b,
                            title: value,
                            updatedAt: new Date().toISOString(),
                          }));
                        }
                        setEditingTitle(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing) return;
                        if (e.key === "Escape") e.currentTarget.value = activeBoard.title;
                        if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
                      }}
                      className="w-full rounded-lg border border-amber-400/70 bg-surface-elevated px-2.5 py-1 text-xl font-bold tracking-tight text-foreground outline-none sm:text-2xl"
                    />
                  ) : (
                    <h1
                      onClick={() => setEditingTitle(true)}
                      title="点击修改主标题"
                      className="cursor-text break-words text-xl font-bold tracking-tight text-foreground transition-opacity hover:opacity-85 sm:text-2xl md:text-[28px]"
                    >
                      {activeBoard.title || "未命名排行榜"}
                    </h1>
                  )}

                  {editingSubtitle ? (
                    <input
                      type="text"
                      autoFocus
                      defaultValue={activeBoard.subtitle}
                      onBlur={(e) => {
                        const value = e.currentTarget.value;
                        if (value !== activeBoard.subtitle) {
                          updateActiveBoard((b) => ({
                            ...b,
                            subtitle: value,
                            updatedAt: new Date().toISOString(),
                          }));
                        }
                        setEditingSubtitle(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing) return;
                        if (e.key === "Escape") e.currentTarget.value = activeBoard.subtitle;
                        if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
                      }}
                      className="mt-1 w-full rounded-md border border-amber-400/70 bg-surface-elevated px-2 py-0.5 text-xs text-muted outline-none sm:text-sm"
                    />
                  ) : activeBoard.subtitle ? (
                    <p
                      onClick={() => setEditingSubtitle(true)}
                      title="点击修改副标题"
                      className="mt-1 cursor-text text-xs text-muted transition-colors hover:text-foreground sm:text-sm"
                    >
                      {activeBoard.subtitle}
                    </p>
                  ) : (
                    <p
                      data-export-ignore="true"
                      onClick={() => setEditingSubtitle(true)}
                      className="mt-1 cursor-text text-xs text-muted/60 hover:text-muted"
                    >
                      点击添加副标题或年度寄语
                    </p>
                  )}
                </div>

                {/* 右侧统计与克制进度条 */}
                <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end sm:gap-1.5">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-surface-elevated px-2.5 py-0.5 font-medium text-muted">
                      {MODE_PRESETS[activeBoard.mode].shortLabel}榜单
                    </span>
                    <span
                      data-testid="ranked-counter"
                      className="inline-flex shrink-0 items-center whitespace-nowrap font-semibold text-foreground"
                    >
                      已排 {rankedCount} / {totalCount}
                    </span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="h-1 w-24 overflow-hidden rounded-full bg-surface-elevated sm:w-32"
                  >
                    <div
                      className="h-full rounded-full bg-amber-500 transition-[width] duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* 排行档位行 */}
              <div className="divide-y divide-border">
                {activeBoard.tiers.map((tier, idx) => (
                  <TierRowCard
                    key={tier.id}
                    tier={tier}
                    items={activeBoard.items}
                    aspectRatio={activeBoard.aspectRatio}
                    density={currentDensity}
                    showTitle={activeBoard.showTitles}
                    tierStyle={currentTierStyle}
                    index={idx}
                    totalTiers={activeBoard.tiers.length}
                    onUpdateTier={handleUpdateTier}
                    onMoveTier={handleMoveTier}
                    onDeleteTier={handleDeleteTier}
                    onEditItem={(item) => setEditingItemId(item.id)}
                    onReturnToPool={handleReturnToPool}
                    onRemoveItem={handleRemoveItem}
                  />
                ))}
              </div>

              {/* 导出图底部署名角标 */}
              <div className="flex items-center justify-between border-t border-border/70 px-4 py-2 text-[11px] text-muted/80 sm:px-5">
                <span>从左到右按个人主观喜好排序 · 越靠左越夯</span>
                <span className="shrink-0 whitespace-nowrap font-medium tracking-wide">
                  movie-game-rank
                </span>
              </div>
            </section>
          </div>

          {/* 新增档位按钮（导出时自动隐藏） */}
          <div data-export-ignore="true" className="mt-3 flex justify-center">
            <button
              type="button"
              onClick={handleAddTier}
              className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-border bg-surface/70 px-4 py-1.5 text-xs font-medium text-muted transition-colors hover:border-foreground/40 hover:bg-surface hover:text-foreground"
            >
              <Plus className="h-3.5 w-3.5" />
              新增档位
            </button>
          </div>

          {/* 桌面端固定底部待排池 / 移动端抽屉待排池（导出时自动隐藏） */}
          <UnrankedPool
            poolRef={poolRef}
            items={unrankedItems}
            aspectRatio={activeBoard.aspectRatio}
            density={currentDensity}
            showTitle={activeBoard.showTitles}
            pinned={poolPinned}
            collapsed={poolCollapsed}
            mobileOpen={mobilePoolOpen}
            onTogglePinned={() => {
              setPoolPinned((p) => {
                if (!p) setPoolCollapsed(false);
                return !p;
              });
            }}
            onToggleCollapsed={() => setPoolCollapsed((c) => !c)}
            onCloseMobile={() => setMobilePoolOpen(false)}
            onSearch={() => setSearchOpen(true)}
            onUploadFiles={(files) => void handleUploadFiles(files)}
            onCreateManualCard={handleCreateManualCard}
            onLoadDemoCards={handleLoadDemoCards}
            onClearPool={handleClearPool}
            onEditItem={(item) => setEditingItemId(item.id)}
            onReturnToPool={handleReturnToPool}
            onRemoveItem={handleRemoveItem}
          />

          <DragOverlay dropAnimation={{ duration: 160, easing: "ease-out" }}>
            {activeDragItem ? (
              <WorkCardBody
                item={activeDragItem}
                aspectRatio={activeBoard.aspectRatio}
                density={dragFromDock ? "compact" : currentDensity}
                showTitle={activeBoard.showTitles}
                isOverlay
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      </main>

      {/* 移动端底部固定操作条（安全区适配，导出时隐藏） */}
      <nav
        aria-label="移动端快捷操作栏"
        data-export-ignore="true"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              setMobileAppearanceOpen(false);
              setMobilePoolOpen((v) => !v);
            }}
            className={cn(
              "inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors",
              mobilePoolOpen
                ? "border-amber-400/70 bg-amber-400/15 text-foreground"
                : "border-border bg-surface-elevated text-foreground",
            )}
          >
            <Layers className="h-4 w-4 text-amber-500 dark:text-amber-400" />
            待排池 ({unrankedItems.length})
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.focus({ preventScroll: true });
              setMobilePoolOpen(false);
              setSearchOpen(true);
            }}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-foreground text-xs font-semibold text-canvas"
          >
            <Search className="h-4 w-4" />
            添加作品
          </button>

          <button
            ref={mobileAppearanceBtnRef}
            type="button"
            onClick={() => {
              setMobilePoolOpen(false);
              setMobileAppearanceOpen((v) => !v);
            }}
            className={cn(
              "inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors",
              mobileAppearanceOpen
                ? "border-foreground/40 bg-surface-elevated text-foreground"
                : "border-border bg-surface-elevated text-foreground",
            )}
          >
            <Palette className="h-4 w-4 text-muted" />
            外观
          </button>
        </div>
      </nav>

      {/* 移动端外观设置底部抽屉 */}
      <FloatingMenu
        open={mobileAppearanceOpen}
        anchorRef={mobileAppearanceBtnRef}
        onClose={() => setMobileAppearanceOpen(false)}
        title="外观设置"
        ariaLabel="外观设置"
      >
        <AppearancePanel
          tierStyle={currentTierStyle}
          aspectRatio={activeBoard.aspectRatio}
          density={currentDensity}
          showTitles={activeBoard.showTitles}
          theme={theme}
          onChangeTierStyle={(style) =>
            updateActiveBoard((b) =>
              b.tierStyle === style
                ? b
                : { ...b, tierStyle: style, updatedAt: new Date().toISOString() },
            )
          }
          onChangeAspectRatio={(ratio) =>
            updateActiveBoard((b) =>
              b.aspectRatio === ratio
                ? b
                : { ...b, aspectRatio: ratio, updatedAt: new Date().toISOString() },
            )
          }
          onChangeDensity={(density) =>
            updateActiveBoard((b) =>
              b.cardDensity === density
                ? b
                : { ...b, cardDensity: density, updatedAt: new Date().toISOString() },
            )
          }
          onToggleShowTitles={() =>
            updateActiveBoard((b) => ({
              ...b,
              showTitles: !b.showTitles,
              updatedAt: new Date().toISOString(),
            }))
          }
          onChangeTheme={(nextTheme) => setTheme(nextTheme)}
        />
      </FloatingMenu>

      <BoardManagerModal
        open={boardManagerOpen}
        boards={boards}
        activeBoardId={activeBoard.id}
        onClose={() => setBoardManagerOpen(false)}
        onSelectBoard={setActiveBoardId}
        onCreateBoard={handleCreateBoard}
        onDuplicateBoard={handleDuplicateBoard}
        onDeleteBoard={handleDeleteBoard}
      />

      {exportPreviewOpen && (
        <ExportPreviewModal
          board={activeBoard}
          theme={theme}
          config={exportConfig}
          isExporting={isExporting}
          exportError={exportError}
          onChangeConfig={handleChangeExportConfig}
          onResetConfig={handleResetExportConfig}
          onDownload={() => void handleExportPng(true)}
          onClose={closeExportPreview}
        />
      )}

      {templateSnapshot && (
        <TemplateExportModal
          boardTitle={templateSnapshot.title}
          itemCount={Object.keys(templateSnapshot.items).length}
          onClose={() => setTemplateSnapshot(null)}
          onConfirm={handleExportJsonTemplate}
        />
      )}

      {searchOpen && (
        <SearchModal
          mode={activeBoard.mode}
          aspectRatio={activeBoard.aspectRatio}
          existingKeys={existingSearchKeys}
          onClose={() => setSearchOpen(false)}
          onAdd={handleAddSearchResult}
          onUpload={(files) => void handleUploadFiles(files)}
        />
      )}

      <ItemEditModal
        key={editingItemId}
        aspectRatio={activeBoard.aspectRatio}
        item={editingItem}
        tiers={activeBoard.tiers}
        currentContainerId={editingContainerId}
        onClose={() => setEditingItemId(null)}
        onSave={handleSaveItem}
        onDelete={handleRemoveItem}
      />

      {toast ? (
        <div
          role="status"
          data-export-ignore="true"
          className={cn(
            "fixed right-4 z-[60] flex max-w-[min(calc(100vw-2rem),420px)] items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-xl backdrop-blur-md animate-fade-in",
            "pointer-events-none bottom-[max(5rem,calc(var(--pool-height,0px)+12px))] md:bottom-[max(1.5rem,calc(var(--pool-height,0px)+12px))]",
            toast.tone === "error"
              ? "border-red-500/40 bg-red-950/95 text-red-100"
              : toast.tone === "info"
                ? "border-border bg-surface/95 text-foreground"
                : "border-emerald-500/35 bg-surface/95 text-foreground",
          )}
        >
          {toast.tone === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
          ) : (
            <Info
              className={cn(
                "mt-0.5 h-4 w-4 shrink-0",
                toast.tone === "error" ? "text-red-400" : "text-sky-400",
              )}
            />
          )}
          <span className="line-clamp-2 break-words leading-snug">{toast.text}</span>
        </div>
      ) : null}
    </div>
  );
}
