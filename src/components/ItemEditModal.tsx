"use client";

import React, { useEffect, useRef, useState } from "react";
import { CoverCropper } from "./CoverCropper";
import { Crop, ImagePlus, Trash2, X } from "lucide-react";
import type { CardAspectRatio, RankItem, TierRow } from "@/types/rank";
import { compressImageFileToDataUrl } from "@/lib/image";
import { displayCoverUrl } from "@/lib/cover-url";
import { cn } from "@/lib/utils";

interface ItemEditModalProps {
  aspectRatio: CardAspectRatio;
  item: RankItem | null;
  tiers: TierRow[];
  currentContainerId: string | null;
  onClose: () => void;
  onSave: (itemId: string, patch: Partial<RankItem>, moveToContainerId?: string) => void;
  onDelete: (itemId: string) => void;
}

export function ItemEditModal({
  item,
  aspectRatio,
  tiers,
  currentContainerId,
  onClose,
  onSave,
  onDelete,
}: ItemEditModalProps) {
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [year, setYear] = useState("");
  const [platform, setPlatform] = useState("");
  const [note, setNote] = useState("");
  const [coverUrl, setCoverUrl] = useState(item?.coverUrl ?? "");
  const [cropping, setCropping] = useState(false);
  const [targetContainerId, setTargetContainerId] = useState("unranked");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!item) return;
    setTitle(item.title);
    setSubtitle(item.subtitle ?? "");
    setYear(item.year ? String(item.year) : "");
    setPlatform(item.platform ?? "");
    setNote(item.note ?? "");
    setCoverUrl(item.coverUrl);
    setTargetContainerId(currentContainerId ?? "unranked");
  }, [item, currentContainerId]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !cropping) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [item, cropping, onClose]);

  if (!item) return null;

  const previewUrl = displayCoverUrl(coverUrl);
  const handleReplaceImage = async (file: File) => {
    const compressed = await compressImageFileToDataUrl(file);
    setCoverUrl(compressed);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedYear = year.trim() ? Number(year.trim()) : undefined;
    onSave(
      item.id,
      {
        title: title.trim() || "未命名作品",
        subtitle: subtitle.trim() || undefined,
        year: parsedYear && Number.isFinite(parsedYear) ? parsedYear : undefined,
        platform: platform.trim() || undefined,
        note: note.trim() || undefined,
        coverUrl,
      },
      targetContainerId !== currentContainerId ? targetContainerId : undefined,
    );
    onClose();
  };

  const overlay = "fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4 animate-fade-in";
  if (cropping && previewUrl) {
    return (
      <div data-export-ignore="true" className={overlay} onClick={() => setCropping(false)}>
        <CoverCropper
          src={previewUrl}
          ratio={aspectRatio}
          onCancel={() => setCropping(false)}
          onApply={(url) => {
            setCoverUrl(url);
            setCropping(false);
          }}
        />
      </div>
    );
  }

  return (
    <div data-export-ignore="true" className={overlay} onClick={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label="编辑作品"
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-border bg-surface shadow-2xl sm:rounded-2xl animate-modal-in"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3 sm:px-5 sm:py-3.5">
          <h2 className="text-[15px] font-bold text-foreground">编辑作品与快捷归档</h2>
          <button
            type="button"
            aria-label="关闭编辑"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-elevated hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          <div className="flex items-start gap-3.5 sm:gap-4">
            <div className="w-[84px] shrink-0 space-y-2 sm:w-24">
              <div style={{ aspectRatio: aspectRatio.replace(":", "/") }} className="relative overflow-hidden rounded-lg border border-border bg-surface-elevated">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt={title}
                  className="h-full w-full object-cover"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      void handleReplaceImage(file);
                      e.target.value = "";
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute inset-x-1 bottom-1 inline-flex items-center justify-center gap-1 rounded bg-black/75 py-1 text-[10px] font-medium text-white backdrop-blur-sm hover:bg-black"
                >
                  <ImagePlus className="h-3 w-3" />
                  换封面
                </button>
              </div>
              <button
                type="button"
                disabled={!previewUrl}
                onClick={() => setCropping(true)}
                className="flex h-8 w-full items-center justify-center gap-1 rounded-lg border border-border text-xs font-medium hover:bg-surface-elevated"
              >
                <Crop size={13} />
                裁剪封面
              </button>
            </div>

            <div className="min-w-0 flex-1 space-y-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  作品名称
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground outline-none focus:border-amber-400 sm:h-9"
                />
              </div>

              {/* 桌面端与封面并排显示 */}
              <div className="hidden grid-cols-2 gap-2 sm:grid">
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    年份（可选）
                  </label>
                  <input
                    type="number"
                    placeholder={String(new Date().getFullYear())}
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="h-9 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    平台 / 导演
                  </label>
                  <input
                    type="text"
                    placeholder="PC / PS5 / 院线"
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    className="h-9 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="sm:hidden">
                <label className="mb-1 block text-xs font-medium text-muted">
                  英文名 / 副标题
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="可选"
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground outline-none focus:border-amber-400"
                />
              </div>
            </div>
          </div>

          {/* 移动端独占全宽行，防止年份和平台输入框过窄换行 */}
          <div className="grid grid-cols-2 gap-2.5 sm:hidden">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">
                年份（可选）
              </label>
              <input
                type="number"
                placeholder={String(new Date().getFullYear())}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">
                平台 / 导演
              </label>
              <input
                type="text"
                placeholder="PC / PS5 / 院线"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div className="hidden sm:block">
            <label className="mb-1 block text-xs font-medium text-muted">
              英文名或副标题（可选）
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-surface-elevated px-3 text-sm text-foreground outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted">
              一句年度短评（悬停卡片可查看）
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="例如：美术与节奏都无可挑剔，年度个人第一"
              className="w-full resize-none rounded-lg border border-border bg-surface-elevated px-3 py-2 text-sm text-foreground outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">
              快速移动到档位（手机端友好）
            </label>
            <div className="flex flex-wrap gap-2">
              {tiers.map((tier) => {
                const selected = targetContainerId === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setTargetContainerId(tier.id)}
                    className={cn(
                      "min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-bold transition-transform",
                      selected && "scale-105 ring-2 ring-foreground/60 ring-offset-2 ring-offset-surface",
                    )}
                    style={{
                      backgroundColor: tier.color,
                      color: "#FFFFFF",
                      textShadow: "0 1px 2px rgba(0,0,0,0.35)",
                    }}
                  >
                    {tier.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setTargetContainerId("unranked")}
                className={cn(
                  "min-h-[36px] rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors",
                  targetContainerId === "unranked"
                    ? "border-foreground bg-foreground text-canvas"
                    : "border-border bg-surface-elevated text-muted hover:text-foreground",
                )}
              >
                待排池
              </button>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-3.5">
          <button
            type="button"
            onClick={() => {
              onDelete(item.id);
              onClose();
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-red-500 transition-colors hover:bg-red-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            删除作品
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-border px-3.5 text-xs font-medium text-muted hover:text-foreground"
            >
              取消
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-foreground px-4 text-xs font-semibold text-canvas hover:opacity-90"
            >
              保存修改
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
