import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createInitialDemoBoards } from "@/lib/demo-data";
import { loadStudioState, saveStudioState, type StudioState } from "@/lib/storage";
import { createId } from "@/lib/utils";
import { useBoardHistory } from "./useBoardHistory";
import type { SaveStatus } from "./TopToolbar";

// 数据库事务负责冲突检测。广播只用于及时更新空闲标签页，不传输图片。
export function useStudioPersistence() {
  const [activeBoardId, setActiveBoardId] = useState("");
  const history = useBoardHistory(activeBoardId);
  const { boards, setBoards } = history;
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveError, setSaveError] = useState("");
  const [readBlocked, setReadBlocked] = useState(false);
  const [conflicts, setConflicts] = useState<string[]>([]);
  const [refresh, setRefresh] = useState(0);
  const channel = useRef<BroadcastChannel | null>(null);
  const base = useRef<StudioState | null>(null);
  const latest = useRef({ boards, activeBoardId });
  const dirty = useRef(false);
  const saving = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydrated = !!activeBoardId;

  useEffect(() => {
    let cancelled = false;
    void loadStudioState().then((result) => {
      if (cancelled) return;
      if (result.status === "loaded") {
        base.current = result.state;
        setBoards(result.state.boards);
        setActiveBoardId(result.state.activeBoardId);
        setSaveStatus("saved");
      } else {
        // 临时视图没有可写基线，即使用户点击重试也只能重新读取。
        const demos = createInitialDemoBoards();
        setBoards(demos);
        setActiveBoardId(demos[0].id);
        setReadBlocked(true);
        setSaveStatus(result.status);
        setSaveError(result.message + " 当前为临时榜单，重读前请先导出本页修改。");
      }
    });
    return () => { cancelled = true; };
  }, [setBoards]);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const updates = new BroadcastChannel("mgr_board_updates");
    channel.current = updates;
    updates.onmessage = () => setRefresh((v) => v + 1);
    return () => { channel.current = null; updates.close(); };
  }, []);

  // 同一页面只允许一个在途写入，保存期间的后续更改基于新版本继续提交。
  const flushSave = useCallback(async () => {
    if (!base.current || saving.current || !dirty.current || conflicts.length) return;
    if (timer.current) clearTimeout(timer.current);
    saving.current = true;
    setSaveStatus("saving");
    try {
      while (base.current && dirty.current) {
        const snapshot = latest.current;
        const result = await saveStudioState(base.current, snapshot.boards, snapshot.activeBoardId);
        if (!result.ok) {
          if (result.reason === "conflict") setConflicts(result.ids);
          setSaveError(result.message);
          setSaveStatus("error");
          return;
        }
        base.current = result.state;
        if (result.changed) channel.current?.postMessage("changed");
        dirty.current = latest.current !== snapshot;
      }
      setSaveError("");
      setSaveStatus("saved");
    } finally {
      saving.current = false;
    }
  }, [conflicts]);

  // useBoardHistory 会构建新的数组，逐项按不可变引用区分加载与真实编辑。
  useLayoutEffect(() => {
    const previous = latest.current;
    latest.current = { boards, activeBoardId };
    if (!hydrated) return;
    if (!base.current) {
      if (previous.activeBoardId) dirty.current = true;
      return;
    }
    const saved = base.current;
    const equal = saved.activeBoardId === activeBoardId && saved.boards.length === boards.length &&
      boards.every((board, index) => board === saved.boards[index]);
    dirty.current = !equal || saving.current;
    if (conflicts.length) return;
    if (!dirty.current) {
      setSaveStatus("saved");
      setSaveError("");
      return;
    }
    setSaveStatus("saving");
    timer.current = setTimeout(() => void flushSave(), 260);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [boards, activeBoardId, hydrated, conflicts, flushSave]);

  useEffect(() => {
    function onHide() {
      if (document.visibilityState === "hidden") void flushSave();
    }
    function onLeave(e: BeforeUnloadEvent) {
      if (!dirty.current) return;
      void flushSave();
      e.preventDefault();
      e.returnValue = "";
    }
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [flushSave]);

  useEffect(() => {
    if (!refresh || saveStatus !== "saved" || dirty.current) return;
    let cancelled = false;
    // 编辑或拖拽中暂缓同步，退出交互后重新检查，避免用远端状态替换草稿。
    let retryTimer: ReturnType<typeof setTimeout>;
    const busy = () => document.querySelector(
      'input:focus, textarea:focus, [role="dialog"], dialog[open], [data-item-id][aria-pressed="true"]',
    );
    const sync = async () => {
      if (cancelled || dirty.current || !base.current) return;
      if (busy()) {
        retryTimer = setTimeout(sync, 400);
        return;
      }
      const result = await loadStudioState(base.current);
      if (cancelled || dirty.current || result.status !== "loaded") return;
      if (busy()) {
        retryTimer = setTimeout(sync, 400);
        return;
      }
      const disk = result.state;
      const id = disk.revisions.has(activeBoardId) ? activeBoardId : disk.activeBoardId;
      base.current = { ...disk, activeBoardId: id };
      setBoards(() => disk.boards);
      setActiveBoardId(id);
      setRefresh(0);
    };
    void sync();
    return () => { cancelled = true; clearTimeout(retryTimer); };
  }, [refresh, saveStatus, activeBoardId, setBoards]);

  const retry = () => {
    if (readBlocked) {
      window.location.reload();
      return;
    }
    if (!conflicts.length || !base.current) {
      void flushSave();
      return;
    }
    // 用户主动选择保留副本。取消过期删除，不再将原 ID 加入本页的删除集合。
    const ids = new Set(conflicts);
    const copies = boards.map((board) => ids.has(board.id)
      ? { ...board, id: createId("board"), title: board.title + "（冲突副本）", isDemo: false }
      : board);
    base.current = {
      ...base.current,
      boards: base.current.boards.filter((board) => !ids.has(board.id)),
      revisions: new Map([...base.current.revisions].filter(([id]) => !ids.has(id))),
    };
    setBoards(() => copies);
    setActiveBoardId(copies[boards.findIndex((b) => b.id === activeBoardId)].id);
    setConflicts([]);
    setRefresh((v) => v + 1);
  };

  let retryLabel = readBlocked ? "重试读取" : "重试保存";
  if (conflicts.length) {
    retryLabel = boards.some((b) => conflicts.includes(b.id)) ? "保留为副本" : "取消过期删除";
  }
  return {
    ...history, hydrated, activeBoardId, setActiveBoardId, saveStatus, saveError, retry, retryLabel,
  };
}
