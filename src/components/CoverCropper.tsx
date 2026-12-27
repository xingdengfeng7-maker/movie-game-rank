"use client";

import { useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { RotateCcw, X } from "lucide-react";
import type { CardAspectRatio } from "@/types/rank";
import { cropCover } from "@/lib/image";

export function CoverCropper({
  src,
  ratio,
  onApply,
  onCancel,
}: {
  src: string;
  ratio: CardAspectRatio;
  onApply: (url: string) => void;
  onCancel: () => void;
}) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area>();
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [width, height] = ratio.split(":").map(Number);

  const reset = () => {
    setCrop({ x: 0, y: 0 });
    setZoom(1);
  };

  async function apply() {
    if (!area || saving) return;
    setSaving(true);
    try {
      onApply(await cropCover(src, area));
    } catch {
      setSaving(false);
      setError(true);
    }
  }

  return (
    <section
      role="dialog"
      aria-label="裁剪封面"
      aria-modal="true"
      onClick={(e) => e.stopPropagation()}
      className="flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-border px-5 py-3.5">
        <div>
          <h2 className="text-sm font-bold text-foreground">裁剪封面 · {ratio}</h2>
          <p className="text-[11px] text-muted">拖动画面并调节缩放，按当前卡片比例裁切</p>
        </div>
        <button
          type="button"
          aria-label="关闭裁剪"
          disabled={saving}
          onClick={onCancel}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-elevated hover:text-foreground disabled:opacity-50"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain p-5 [@media(max-height:450px)]:gap-2 [@media(max-height:450px)]:py-2">
        <div className="relative h-[min(46dvh,360px)] min-h-20 overflow-hidden rounded-xl border border-border bg-canvas">
          <Cropper
            image={src}
            aspect={width / height}
            crop={crop}
            zoom={zoom}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            mediaProps={{ onError: () => setError(true) }}
            onCropComplete={(_, pixels) => setArea(pixels)}
          />
        </div>
        <div className="flex items-center gap-3">
          <label className="flex min-w-0 flex-1 items-center gap-3 text-xs text-muted">
            <span className="shrink-0 font-medium">缩放</span>
            <input
              type="range"
              min={1}
              max={3}
              step={0.01}
              value={zoom}
              className="min-w-0 flex-1 accent-amber-500"
              onChange={(e) => setZoom(Number(e.target.value))}
            />
            <span className="w-10 shrink-0 text-right font-mono text-foreground">
              {Math.round(zoom * 100)}%
            </span>
          </label>
          <button
            type="button"
            onClick={reset}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-medium text-muted hover:bg-surface-elevated hover:text-foreground"
          >
            <RotateCcw className="h-3 w-3" />
            重置裁剪
          </button>
        </div>
        {error ? (
          <p role="alert" className="text-xs text-red-500">
            无法裁剪此图片，请更换封面。
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 justify-end gap-2 border-t border-border px-5 py-3.5 text-xs font-medium">
        <button
          type="button"
          disabled={saving}
          onClick={onCancel}
          className="rounded-lg border border-border px-3.5 py-1.5 text-muted transition-colors hover:text-foreground disabled:opacity-50"
        >
          取消裁剪
        </button>
        <button
          type="button"
          disabled={!area || saving}
          onClick={() => void apply()}
          className="rounded-lg bg-foreground px-4 py-1.5 font-semibold text-canvas transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          应用裁剪
        </button>
      </div>
    </section>
  );
}
