"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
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
import { CheckCircle2, Info, Plus, Redo2, RotateCcw, Type, Undo2 } from "lucide-react";
import type {
  BoardMode,
  CardAspectRatio,
  RankBoard,
  RankItem,
  ThemeMode,
  TierLabelStyle,
  TierRow,
} from "@/types/rank";
import {
  DEFAULT_TIER_STYLE,
  MODE_PRESETS,
  TIER_COLOR_PALETTE,
  TIER_LABEL_STYLES,
  buildTemplatePackage,
  createBoard,
} from "@/lib/presets";
import {
  createDemoCardsForMode,
  createInitialDemoBoards,
  createTextPosterCover,
} from "@/lib/demo-data";
import {
  compressImageFileToDataUrl,
  extractTitleFromFilename,
} from "@/lib/image";
import {
  downloadJsonFile,
  loadStudioState,
  loadTheme,
  parseImportedPackage,
  saveStudioState,
  saveTheme,
} from "@/lib/storage";
import { exportBoardToPng } from "@/lib/export-image";
import { cn, createId } from "@/lib/utils";
import { useBoardHistory } from "./useBoardHistory";
import { SearchModal } from "./SearchModal";
import { TopToolbar } from "@/components/TopToolbar";
import { TierRowCard } from "@/components/TierRowCard";
import { UnrankedPool } from "@/components/UnrankedPool";
import { BoardManagerModal } from "@/components/BoardManagerModal";
import { ItemEditModal } from "@/components/ItemEditModal";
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
  const [hydrated, setHydrated] = useState(false);
  const [activeBoardId, setActiveBoardId] = useState<string>("");
  const { boards, setBoards, updateActiveBoard, step, canUndo, canRedo } = useBoardHistory(activeBoardId);
  const [searchOpen, setSearchOpen] = useState(false);
  const [dragTarget, setDragTarget] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>("dark");

  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [boardManagerOpen, setBoardManagerOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [editingSubtitle, setEditingSubtitle] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const exportRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (text: string, tone: ToastMessage["tone"] = "success") => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast({ id: createId("toast"), text, tone });
      toastTimerRef.current = setTimeout(() => setToast(null), 2800);
    },
    [],
  );

  // 首次挂载：从 IndexedDB 恢复多年度榜单，无数据时载入双模式示例
  useEffect(() => {
    const initialTheme = loadTheme();
    setTheme(initialTheme);
    document.documentElement.classList.toggle("dark", initialTheme === "dark");

    let cancelled = false;
    void loadStudioState().then((saved) => {
      if (cancelled) return;
      if (saved && saved.boards.length > 0) {
        setBoards(saved.boards);
        setActiveBoardId(saved.activeBoardId);
      } else {
        const demos = createInitialDemoBoards(2026);
        setBoards(demos);
        setActiveBoardId(demos[0].id);
      }
      setHydrated(true);
    });

    return () => {
      cancelled = true;
    };
  }, [setBoards]);

  // 同步深浅色主题到 <html> class 与 localStorage
  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.classList.toggle("dark", theme === "dark");
    saveTheme(theme);
  }, [theme, hydrated]);

  // 防抖写入 IndexedDB
  useEffect(() => {
    if (!hydrated || boards.length === 0 || !activeBoardId) return;
    const timer = setTimeout(() => {
      void saveStudioState(boards, activeBoardId);
    }, 220);
    return () => clearTimeout(timer);
  }, [boards, activeBoardId, hydrated]);

  const savedBoard = boards.find((b) => b.id === activeBoardId) ?? boards[0];
  const activeBoard = useMemo(() => savedBoard && activeDragId && dragTarget
    ? moveCard(savedBoard, activeDragId, dragTarget)
    : savedBoard, [savedBoard, activeDragId, dragTarget]);

  useEffect(() => {
    if (boardManagerOpen || editingItemId || searchOpen || activeDragId || isExporting) return;
    function handleKey(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.isComposing || e.defaultPrevented) return;
      if (e.target instanceof HTMLElement &&
        (e.target.isContentEditable || e.target.closest("input,textarea,select"))) return;
      const key = e.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      e.preventDefault();
      step(key === "y" || e.shiftKey ? "future" : "past");
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [step, boardManagerOpen, editingItemId, searchOpen, activeDragId, isExporting]);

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
  useEffect(() => {
    if (!hydrated) return;
    const handlePaste = async (e: ClipboardEvent) => {
      const clipboardItems = Array.from(e.clipboardData?.items ?? []);
      const imageItem = clipboardItems.find((item) =>
        item.type.startsWith("image/"),
      );
      if (!imageItem) return;
      setSearchOpen(false);

      const file = imageItem.getAsFile();
      if (!file) return;
      e.preventDefault();

      try {
        const coverUrl = await compressImageFileToDataUrl(file);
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
          items: { ...board.items, [newCard.id]: newCard },
          unrankedIds: [...board.unrankedIds, newCard.id],
          updatedAt: new Date().toISOString(),
        }));
        showToast("已从剪贴板粘贴图片到待排池");
      } catch {
        showToast("粘贴图片失败，请重试。", "error");
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [hydrated, showToast, updateActiveBoard]);

  // @dnd-kit 传感器（点击与拖拽分离，手机端长按防误触）
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
  }, []);

  // 跨容器只预览，松手才提交一次。取消拖拽不会触发历史或持久化。
  const handleDragOver = (event: DragOverEvent) => {
    if (!event.over || !activeBoard) return;
    const id = String(event.active.id);
    const over = String(event.over.id);
    if (findContainerOfItem(activeBoard, id) !== findContainerOfItem(activeBoard, over)) {
      setDragTarget(findContainerOfItem(savedBoard, id) === findContainerOfItem(savedBoard, over) ? null : over);
    }
  };

  const cancelDrag = () => {
    setActiveDragId(null);
    setDragTarget(null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    cancelDrag();
    if (!event.over) return;
    const id = String(event.active.id);
    const over = String(event.over.id);
    const target = over === id ? dragTarget : over;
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
      items: { ...board.items, [item.id]: item },
      unrankedIds: [...board.unrankedIds, item.id],
      updatedAt: new Date().toISOString(),
    }));
    showToast(`已将「${item.title}」加入待排池`);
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
    showToast("已清空待排池", "info");
  }, [showToast, updateActiveBoard]);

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

  // 多年度榜单管理
  const handleCreateBoard = useCallback(
    (mode: BoardMode, year: number) => {
      const created = createBoard(mode, year);
      setBoards((prev) => [created, ...prev]);
      setActiveBoardId(created.id);
      showToast(`已创建「${created.title}」`);
    },
    [setBoards, showToast],
  );

  const handleDuplicateBoard = useCallback(
    (boardId: string) => {
      const source = boards.find((b) => b.id === boardId);
      if (!source) return;
      const cloned: RankBoard = JSON.parse(JSON.stringify(source));
      cloned.id = createId("board");
      cloned.title = `${source.title} (副本)`;
      cloned.createdAt = new Date().toISOString();
      cloned.updatedAt = cloned.createdAt;
      setBoards((prev) => [cloned, ...prev]);
      setActiveBoardId(cloned.id);
      showToast("已复制榜单副本");
    },
    [boards, setBoards, showToast],
  );

  const handleDeleteBoard = useCallback(
    (boardId: string) => {
      if (boards.length <= 1) return;
      const next = boards.filter((b) => b.id !== boardId);
      if (activeBoardId === boardId) setActiveBoardId(next[0].id);
      setBoards((prev) => prev.filter((b) => b.id !== boardId));
      showToast("已删除榜单", "info");
    },
    [activeBoardId, boards, setBoards, showToast],
  );

  // 导出 PNG / JSON 与导入 JSON
  const handleExportPng = useCallback(async () => {
    if (!exportRef.current || !activeBoard || isExporting) return;
    setIsExporting(true);
    try {
      const filename = await exportBoardToPng(
        exportRef.current,
        activeBoard.title,
        theme,
      );
      showToast(`已导出高清长图：${filename}`);
    } catch {
      showToast("导出 PNG 失败，请检查是否有跨域图片。", "error");
    } finally {
      setIsExporting(false);
    }
  }, [activeBoard, isExporting, showToast, theme]);

  const handleExportJsonFull = useCallback(() => {
    if (!activeBoard) return;
    const pkg = buildTemplatePackage(activeBoard, "full-board");
    downloadJsonFile(pkg, `${activeBoard.year}-${activeBoard.mode}-backup.json`);
    showToast("已导出完整备份 JSON");
  }, [activeBoard, showToast]);

  const handleExportJsonTemplate = useCallback(() => {
    if (!activeBoard) return;
    const pkg = buildTemplatePackage(activeBoard, "template-pack");
    downloadJsonFile(pkg, `${activeBoard.year}-${activeBoard.mode}-template.json`);
    showToast("已导出待排模板包 JSON（可分享他人开排）");
  }, [activeBoard, showToast]);

  const handleImportJsonFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const { board, packageType } = parseImportedPackage(text);
        setBoards((prev) => [board, ...prev]);
        setActiveBoardId(board.id);
        showToast(
          packageType === "template-pack"
            ? `已导入模板包「${board.title}」，所有作品已放入待排池`
            : `已导入完整榜单「${board.title}」`,
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : "导入 JSON 失败";
        showToast(message, "error");
      }
    },
    [setBoards, showToast],
  );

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
  const activeDragItem = activeDragId ? activeBoard.items[activeDragId] : null;
  const editingItem = editingItemId ? activeBoard.items[editingItemId] : null;
  const editingContainerId = editingItemId
    ? findContainerOfItem(activeBoard, editingItemId)
    : null;
  const currentTierStyle: TierLabelStyle =
    activeBoard.tierStyle ?? DEFAULT_TIER_STYLE;
  const currentTierStyleOption =
    TIER_LABEL_STYLES.find((opt) => opt.id === currentTierStyle) ??
    TIER_LABEL_STYLES[0];

  return (
    <div className="min-h-screen bg-canvas text-foreground transition-colors">
      <TopToolbar
        board={activeBoard}
        boardCount={boards.length}
        theme={theme}
        isExporting={isExporting}
        onOpenBoardManager={() => setBoardManagerOpen(true)}
        onChangeAspectRatio={(ratio: CardAspectRatio) =>
          updateActiveBoard((b) => b.aspectRatio === ratio ? b : ({
            ...b,
            aspectRatio: ratio,
            updatedAt: new Date().toISOString(),
          }))
        }
        onToggleShowTitles={() =>
          updateActiveBoard((b) => ({
            ...b,
            showTitles: !b.showTitles,
            updatedAt: new Date().toISOString(),
          }))
        }
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        onExportPng={() => void handleExportPng()}
        onExportJsonFull={handleExportJsonFull}
        onExportJsonTemplate={handleExportJsonTemplate}
        onImportJsonFile={(file) => void handleImportJsonFile(file)}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-4 sm:px-6 sm:py-5">
        <DndContext
          id="rank-studio-dnd"
          sensors={sensors}
          collisionDetection={studioCollisionDetection}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={cancelDrag}
        >
          {/* 档位艺术字风格实时预览条（导出时自动隐藏） */}
          <div
            data-export-ignore="true"
            className="mb-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border bg-surface px-3.5 py-2"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-muted">
                <Type className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
                档位字体：
              </span>
              {TIER_LABEL_STYLES.map((opt) => {
                const active = opt.id === currentTierStyle;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      updateActiveBoard((b) => b.tierStyle === opt.id ? b : ({
                        ...b,
                        tierStyle: opt.id,
                        updatedAt: new Date().toISOString(),
                      }))
                    }
                    className={cn(
                      "whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                      active
                        ? "bg-foreground text-canvas shadow-sm"
                        : "bg-surface-elevated text-muted hover:text-foreground",
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1.5">
              <p className="mr-2 hidden text-[11px] text-muted xl:block">
                {currentTierStyleOption.description}
              </p>
              <button
                type="button"
                title="将当前表中已排作品全部退回待排池（支持 Ctrl+Z 撤销）"
                disabled={rankedCount === 0 || !!activeDragId}
                onClick={handleClearRankedToPool}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-surface-elevated/70 px-2.5 py-1 text-xs font-medium text-muted transition-colors enabled:hover:border-foreground/30 enabled:hover:text-foreground disabled:opacity-35"
              >
                <RotateCcw size={14} />
                清空榜单
              </button>
              <button type="button" title="撤销 (Ctrl+Z)" aria-label="撤销" disabled={!canUndo || !!activeDragId}
                className="rounded-lg p-1.5 enabled:hover:bg-surface-elevated disabled:opacity-30" onClick={() => step("past")}>
                <Undo2 size={16} />
              </button>
              <button type="button" title="重做 (Ctrl+Y)" aria-label="重做" disabled={!canRedo || !!activeDragId}
                className="rounded-lg p-1.5 enabled:hover:bg-surface-elevated disabled:opacity-30" onClick={() => step("future")}>
                <Redo2 size={16} />
              </button>
            </div>
          </div>

          {/* 可导出的净版榜单主体 */}
          <div
            ref={exportRef}
            className="rounded-2xl bg-canvas p-1 sm:p-2"
          >
            <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xl shadow-black/10 dark:shadow-black/35">
              {/* 榜单头部（支持点击编辑） */}
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
                <div className="min-w-0 flex-1">
                  {editingTitle ? (
                    <input
                      type="text"
                      autoFocus
                      defaultValue={activeBoard.title}
                      onBlur={(e) => {
                        const value = e.currentTarget.value;
                        if (value !== activeBoard.title) {
                          updateActiveBoard((b) => ({ ...b, title: value, updatedAt: new Date().toISOString() }));
                        }
                        setEditingTitle(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing) return;
                        if (e.key === "Escape") e.currentTarget.value = activeBoard.title;
                        if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
                      }}
                      className="w-full rounded-lg border border-amber-400/70 bg-surface-elevated px-2.5 py-1 text-2xl font-bold tracking-tight text-foreground outline-none sm:text-3xl"
                    />
                  ) : (
                    <h1
                      onClick={() => setEditingTitle(true)}
                      title="点击修改主标题"
                      className="cursor-text text-2xl font-bold tracking-tight text-foreground transition-opacity hover:opacity-85 sm:text-3xl"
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
                          updateActiveBoard((b) => ({ ...b, subtitle: value, updatedAt: new Date().toISOString() }));
                        }
                        setEditingSubtitle(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing) return;
                        if (e.key === "Escape") e.currentTarget.value = activeBoard.subtitle;
                        if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
                      }}
                      className="mt-1.5 w-full rounded-md border border-amber-400/70 bg-surface-elevated px-2 py-0.5 text-sm text-muted outline-none"
                    />
                  ) : (
                    <p
                      onClick={() => setEditingSubtitle(true)}
                      title="点击修改副标题"
                      className="mt-1.5 cursor-text text-sm text-muted transition-colors hover:text-foreground"
                    >
                      {activeBoard.subtitle || "点击添加副标题或年度寄语"}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2 text-xs text-muted">
                  <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-border bg-surface-elevated px-3 py-1 font-medium leading-none">
                    {activeBoard.year} · {MODE_PRESETS[activeBoard.mode].shortLabel}
                  </span>
                  <span
                    data-testid="ranked-counter"
                    className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-border bg-surface-elevated px-3 py-1 font-medium leading-none"
                  >
                    已排 {rankedCount} / {totalCount}
                  </span>
                </div>
              </div>

              {/* 五档（或自定义）排行行 */}
              <div className="divide-y divide-border">
                {activeBoard.tiers.map((tier, idx) => (
                  <TierRowCard
                    key={tier.id}
                    tier={tier}
                    items={activeBoard.items}
                    aspectRatio={activeBoard.aspectRatio}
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
              <div className="flex items-center justify-between border-t border-border/70 px-5 py-2.5 text-[11px] text-muted/80">
                <span>从左到右按个人主观喜好排序 · 越靠左越夯</span>
                <span className="font-medium tracking-wide">
                  movie-game-rank · 从夯到拉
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

          {/* 底部待排作品池（导出时自动隐藏） */}
          <UnrankedPool
            items={unrankedItems}
            aspectRatio={activeBoard.aspectRatio}
            showTitle={activeBoard.showTitles}
            onSearch={() => setSearchOpen(true)}
            onUploadFiles={(files) => void handleUploadFiles(files)}
            onCreateManualCard={handleCreateManualCard}
            onLoadDemoCards={handleLoadDemoCards}
            onClearPool={handleClearPool}
            onEditItem={(item) => setEditingItemId(item.id)}
            onReturnToPool={handleReturnToPool}
            onRemoveItem={handleRemoveItem}
          />

          <DragOverlay dropAnimation={{ duration: 180, easing: "ease-out" }}>
            {activeDragItem ? (
              <WorkCardBody
                item={activeDragItem}
                aspectRatio={activeBoard.aspectRatio}
                showTitle={activeBoard.showTitles}
                isOverlay
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      </main>

      <BoardManagerModal
        open={boardManagerOpen}
        boards={boards}
        activeBoardId={activeBoard.id}
        onClose={() => setBoardManagerOpen(false)}
        onSelectBoard={(boardId) => setActiveBoardId(boardId)}
        onCreateBoard={handleCreateBoard}
        onDuplicateBoard={handleDuplicateBoard}
        onDeleteBoard={handleDeleteBoard}
      />

      {searchOpen && (
        <SearchModal
          mode={activeBoard.mode}
          aspectRatio={activeBoard.aspectRatio}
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
            "fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium shadow-xl backdrop-blur-md",
            toast.tone === "error"
              ? "border-red-500/40 bg-red-950/90 text-red-100"
              : toast.tone === "info"
                ? "border-border bg-surface/95 text-foreground"
                : "border-emerald-500/35 bg-surface/95 text-foreground",
          )}
        >
          {toast.tone === "success" ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          ) : (
            <Info className={cn("h-4 w-4", toast.tone === "error" ? "text-red-400" : "text-sky-400")} />
          )}
          <span>{toast.text}</span>
        </div>
      ) : null}
    </div>
  );
}
