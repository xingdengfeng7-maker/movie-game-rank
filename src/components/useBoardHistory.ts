import { useCallback, useMemo, useState } from "react";
import type { RankBoard } from "@/types/rank";

interface History {
  present: RankBoard;
  past: RankBoard[];
  future: RankBoard[];
}

const initial = (present: RankBoard): History => ({ present, past: [], future: [] });

// 仅保存不可变榜单引用，图片字符串和未修改的作品共享，历史不写入 IndexedDB。
export function useBoardHistory(activeId: string) {
  const [entries, setEntries] = useState<History[]>([]);
  const boards = useMemo(() => entries.map((entry) => entry.present), [entries]);
  const current = entries.find((entry) => entry.present.id === activeId);

  const setBoards = useCallback((next: RankBoard[] | ((prev: RankBoard[]) => RankBoard[])) => {
    setEntries((prev) => {
      if (typeof next !== "function") return next.map(initial);
      const byBoard = new Map(prev.map((entry) => [entry.present, entry]));
      return next(prev.map((entry) => entry.present)).map((board) => byBoard.get(board) ?? initial(board));
    });
  }, []);

  const change = useCallback((modify: (entry: History) => History) => {
    setEntries((prev) => prev.map((entry) => entry.present.id === activeId ? modify(entry) : entry));
  }, [activeId]);

  const updateActiveBoard = useCallback((update: (board: RankBoard) => RankBoard) => {
    change((entry) => {
      const present = update(entry.present);
      if (present === entry.present) return entry;
      return { past: [entry.present, ...entry.past.slice(0, 29)], present, future: [] };
    });
  }, [change]);

  const step = useCallback((direction: "past" | "future") => {
    change((entry) => {
      const [snapshot, ...rest] = entry[direction];
      if (!snapshot) return entry;
      const opposite = direction === "past" ? "future" : "past";
      return {
        ...entry,
        present: { ...snapshot, updatedAt: new Date().toISOString() },
        [direction]: rest,
        [opposite]: [entry.present, ...entry[opposite]],
      };
    });
  }, [change]);

  return { boards, setBoards, updateActiveBoard, step, canUndo: !!current?.past.length, canRedo: !!current?.future.length };
}
