"use client";

import { useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import type { CardAspectRatio } from "@/types/rank";
import { cropCover } from "@/lib/image";

export function CoverCropper({ src, ratio, onApply, onCancel }: {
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
    <section role="dialog" aria-label="裁剪封面" aria-modal="true" onClick={(e) => e.stopPropagation()}
      className="w-full max-w-lg space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-2xl">
      <h2 className="text-sm font-bold">裁剪封面 · {ratio}</h2>
      <div className="relative h-[min(45dvh,360px)] overflow-hidden rounded-lg bg-canvas">
        <Cropper image={src} aspect={width / height} crop={crop} zoom={zoom}
          onCropChange={setCrop} onZoomChange={setZoom}
          mediaProps={{ onError: () => setError(true) }}
          onCropComplete={(_, pixels) => setArea(pixels)} />
      </div>
      <label className="flex items-center gap-3 text-xs text-muted">
        缩放
        <input type="range" min={1} max={3} step={0.01} value={zoom} className="min-w-0 flex-1 accent-amber-500"
          onChange={(e) => setZoom(Number(e.target.value))} />
        {Math.round(zoom * 100)}%
      </label>
      {error && <p role="alert" className="text-xs text-red-500">无法裁剪此图片，请更换封面。</p>}
      <div className="flex justify-end gap-2 text-xs font-medium">
        <button type="button" disabled={saving} onClick={onCancel} className="rounded-lg border border-border px-3 py-2">取消裁剪</button>
        <button type="button" disabled={!area || saving} onClick={() => void apply()}
          className="rounded-lg bg-foreground px-4 py-2 text-canvas disabled:opacity-50">应用裁剪</button>
      </div>
    </section>
  );
}
