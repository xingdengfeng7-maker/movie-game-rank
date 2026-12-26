"use client";

import { useEffect, useRef, useState } from "react";
import { Film, Gamepad2, ImagePlus, Loader2, Search, X } from "lucide-react";
import type { BoardMode, CardAspectRatio, RankItem } from "@/types/rank";
import type { SearchResponse, SearchResult } from "@/types/search";
import { compressImageFileToDataUrl } from "@/lib/image";
import { proxyUrl } from "@/lib/cover-url";
import { cn, createId } from "@/lib/utils";

interface SearchModalProps {
  mode: BoardMode;
  aspectRatio: CardAspectRatio;
  onClose: () => void;
  onAdd: (item: RankItem) => void;
  onUpload: (files: File[]) => void;
}

function CoverChoice({ result, wide, busy, onChoose }: {
  result: SearchResult;
  wide: boolean;
  busy: string | null;
  onChoose: (url: string) => void;
}) {
  const [index, setIndex] = useState(0);
  const { portrait, landscape, title, year, subtitle, externalId } = result;
  const url = (wide ? [...landscape, ...portrait] : [...portrait, ...landscape])[index];

  return (
    <button type="button" disabled={!url || !!busy} onClick={() => onChoose(proxyUrl(url))}
      aria-label={`添加 ${title}`}
      className="group min-w-0 rounded-xl border border-border bg-canvas text-left transition enabled:hover:border-amber-500 disabled:opacity-60">
      <div className={cn("relative grid place-items-center overflow-hidden rounded-t-xl bg-surface-elevated", wide ? "aspect-video" : "aspect-[2/3]")}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={url} src={proxyUrl(url)} alt="" loading="lazy" onError={() => setIndex(index + 1)}
            className="absolute inset-0 h-full w-full object-cover" />
        ) : <span className="text-xs text-muted">封面不可用</span>}
        {busy === externalId && <Loader2 className="relative h-6 w-6 animate-spin text-white" />}
      </div>
      <div className="p-2.5">
        <p className="truncate text-sm font-semibold" title={title}>{title}</p>
        <p className="mt-1 truncate text-xs text-muted">{[year, subtitle].filter(Boolean).join(" · ") || (result.source === "steam" ? "Steam" : "TMDB")}</p>
      </div>
    </button>
  );
}

export function SearchModal({ mode, aspectRatio, onClose, onAdd, onUpload }: SearchModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const pending = useRef<AbortController | null>(null);
  const [kind, setKind] = useState<"movie" | "game">(mode === "movie" ? "movie" : "game");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const wide = aspectRatio === "16:9" || (aspectRatio === "1:1" && kind === "game");

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => {
      pending.current?.abort();
      el.close();
    };
  }, []);

  async function search() {
    if (!query.trim() || loading || adding) return;
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setResults([]);
    setMessage("");
    try {
      const response = await fetch(`/api/search/${kind}?q=${encodeURIComponent(query.trim())}`, { signal: controller.signal });
      const data: SearchResponse = await response.json();
      if (controller.signal.aborted) return;
      setResults(data.results);
      setMessage(data.message ?? (data.results.length ? "" : "未找到带封面的作品，试试其他关键词。"));
    } catch {
      if (!controller.signal.aborted) setMessage("搜索失败，请检查网络或使用本地传图。");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  async function add(result: SearchResult, url: string) {
    const controller = new AbortController();
    pending.current = controller;
    setAdding(result.externalId);
    setMessage("");
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error();
      const coverUrl = await compressImageFileToDataUrl(await response.blob(), 1280, 0.9, true);
      if (controller.signal.aborted) return;
      const { title, year, source, externalId, subtitle } = result;
      onAdd({
        id: createId("item"), title, year, source, externalId, subtitle, coverUrl,
        platform: source === "steam" ? "Steam" : undefined,
        createdAt: new Date().toISOString(),
      });
      onClose();
    } catch {
      if (!controller.signal.aborted) {
        setMessage("无法读取封面，请重试或从本地传图。");
        setAdding(null);
      }
    }
  }

  return (
    <dialog ref={dialog} onCancel={onClose} aria-label="在线搜索"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-2xl border border-border bg-surface text-foreground shadow-2xl backdrop:bg-black/65 backdrop:backdrop-blur-sm">
      <div className="flex max-h-[85dvh] flex-col">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="text-sm font-bold">在线搜索</h2>
          <button type="button" aria-label="关闭搜索" onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-surface-elevated"><X size={16} /></button>
        </div>
        <div className="space-y-3 p-5">
          <div className="flex gap-2">
            {(["movie", "game"] as const).map((key) => (
              <button key={key} type="button" aria-pressed={kind === key} disabled={!!adding}
                onClick={() => {
                  if (key === kind) return;
                  pending.current?.abort();
                  setKind(key);
                  setLoading(false);
                  setMessage("");
                  setResults([]);
                }}
                className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium",
                  kind === key ? "bg-foreground text-canvas" : "bg-surface-elevated text-muted")}>
                {key === "movie" ? <><Film size={14} />电影 · TMDB</> : <><Gamepad2 size={14} />游戏 · Steam</>}
              </button>
            ))}
          </div>
          <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void search(); }}>
            <input type="search" autoFocus required maxLength={100} aria-label="作品名"
              placeholder={kind === "movie" ? "输入电影名或原名" : "输入中文或英文游戏名"}
              value={query} onChange={(event) => setQuery(event.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-border bg-canvas px-3 py-2 text-sm outline-none focus:border-amber-400" />
            <button disabled={!query.trim() || loading || !!adding} className="flex items-center gap-1.5 rounded-lg bg-foreground px-4 text-xs font-semibold text-canvas disabled:opacity-50">
              {loading ? <Loader2 className="animate-spin" size={15} /> : <Search size={15} />}搜索
            </button>
          </form>
          <p role="status" className="text-xs leading-5 text-muted">{loading ? "正在搜索…" : message || "点击封面加入待排池，图片将保存在此浏览器中。"}</p>
        </div>
        {!!results.length && (
          <div className={cn("grid grid-cols-2 gap-3 overflow-y-auto px-5 pb-5", wide ? "sm:grid-cols-3" : "sm:grid-cols-4")}>
            {results.map((result) => (
              <CoverChoice key={result.externalId} result={result} wide={wide} busy={adding} onChoose={(url) => void add(result, url)} />
            ))}
          </div>
        )}
        <div className="border-t border-border px-5 py-3">
          <input hidden type="file" accept="image/*" multiple ref={file} onChange={(event) => {
            if (event.target.files?.length) {
              onUpload(Array.from(event.target.files));
              onClose();
            }
          }} />
          <button type="button" disabled={!!adding} onClick={() => file.current?.click()} className="flex items-center gap-2 rounded-lg py-1 text-xs font-medium text-muted hover:text-foreground">
            <ImagePlus size={16} />本地传图
          </button>
        </div>
      </div>
    </dialog>
  );
}
