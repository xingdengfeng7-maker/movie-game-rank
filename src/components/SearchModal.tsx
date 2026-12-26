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
      className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-canvas text-left shadow-sm transition-all enabled:hover:border-amber-400/70 enabled:hover:shadow-md disabled:opacity-60">
      <div className={cn("relative grid w-full shrink-0 place-items-center overflow-hidden bg-surface-elevated", wide ? "aspect-video" : "aspect-[2/3]")}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={url} src={proxyUrl(url)} alt="" loading="lazy" onError={() => setIndex(index + 1)}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-200 group-enabled:group-hover:scale-[1.03]" />
        ) : <span className="text-xs text-muted">封面不可用</span>}
        {busy === externalId && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/45 backdrop-blur-[1px]">
            <Loader2 className="h-6 w-6 animate-spin text-white" />
          </div>
        )}
      </div>
      <div className="w-full shrink-0 p-2.5">
        <p className="truncate text-xs font-semibold leading-snug text-foreground sm:text-sm" title={title}>{title}</p>
        <p className="mt-0.5 truncate text-[11px] leading-snug text-muted">
          {[year, subtitle].filter(Boolean).join(" · ") ||
            (result.source === "steam"
              ? "Steam"
              : result.source === "bangumi"
                ? "Bangumi"
                : "TMDB")}
        </p>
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
  const wide = aspectRatio === "16:9";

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
        platform:
          source === "steam"
            ? "Steam"
            : source === "bangumi"
              ? "主机 / PC"
              : undefined,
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
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-500 dark:text-amber-400">
              <Search size={16} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">在线搜索</h2>
              <p className="text-[11px] text-muted">Steam + Bangumi 免 Key 中文搜游戏 · TMDB 搜电影</p>
            </div>
          </div>
          <button type="button" aria-label="关闭搜索" onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"><X size={16} /></button>
        </div>
        <div className="space-y-3 p-5">
          <div className="inline-flex rounded-lg border border-border bg-canvas p-0.5">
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
                className={cn("flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  kind === key ? "bg-foreground text-canvas shadow-sm" : "text-muted hover:text-foreground")}>
                {key === "movie" ? <><Film size={14} />电影 · TMDB</> : <><Gamepad2 size={14} />游戏 · Steam / 中文</>}
              </button>
            ))}
          </div>
          <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void search(); }}>
            <div className="relative min-w-0 flex-1">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input type="search" autoFocus required maxLength={100} aria-label="作品名"
                placeholder={kind === "movie" ? "输入电影名或原名" : "输入中文或英文游戏名"}
                value={query} onChange={(event) => setQuery(event.target.value)}
                className="w-full rounded-lg border border-border bg-canvas py-2 pl-9 pr-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted/70 focus:border-amber-400" />
            </div>
            <button disabled={!query.trim() || loading || !!adding} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-foreground px-4 py-2 text-xs font-semibold text-canvas transition-opacity hover:opacity-90 disabled:opacity-50">
              {loading ? <Loader2 className="animate-spin" size={15} /> : <Search size={15} />}搜索
            </button>
          </form>
          <p role="status" className="text-xs leading-5 text-muted">{loading ? "正在搜索…" : message || "点击封面加入待排池，图片将保存在此浏览器中。"}</p>
        </div>
        {!!results.length && (
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
            <div className={cn("grid grid-cols-2 gap-3", wide ? "sm:grid-cols-3" : "sm:grid-cols-4")}>
              {results.map((result) => (
                <CoverChoice key={result.externalId} result={result} wide={wide} busy={adding} onChoose={(url) => void add(result, url)} />
              ))}
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-elevated/40 px-5 py-3">
          <input hidden type="file" accept="image/*" multiple ref={file} onChange={(event) => {
            if (event.target.files?.length) {
              onUpload(Array.from(event.target.files));
              onClose();
            }
          }} />
          <button type="button" disabled={!!adding} onClick={() => file.current?.click()} className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated">
            <ImagePlus size={15} className="text-amber-500 dark:text-amber-400" />本地传图
          </button>
          <span className="text-[11px] text-muted">或在工作台按 Ctrl+V 粘贴截图</span>
        </div>
      </div>
    </dialog>
  );
}
