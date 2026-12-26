"use client";

import React, { useEffect, useRef, useState } from "react";
import { ImagePlus, Trash2, X } from "lucide-react";
import type { RankItem, TierRow } from "@/types/rank";
import { compressImageFileToDataUrl } from "@/lib/image";
import { cn } from "@/lib/utils";

interface ItemEditModalProps {
  item: RankItem | null;
  tiers: TierRow[];
  currentContainerId: string | null;
  onClose: () => void;
  onSave: (itemId: string, patch: Partial<RankItem>, moveToContainerId?: string) => void;
  onDelete: (itemId: string) => void;
}

export function ItemEditModal({
  item,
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
  const [coverUrl, setCoverUrl] = useState("");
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

  if (!item) return null;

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

  return (
    <div
      data-export-ignore="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label="编辑作品"
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="text-sm font-bold text-foreground">编辑作品与快捷归档</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-elevated hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex gap-4">
            <div className="relative h-28 w-24 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-elevated">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={coverUrl}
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

            <div className="flex-1 space-y-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-muted">
                  作品名称
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-sm text-foreground outline-none focus:border-amber-400"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-muted">
                    年份（可选）
                  </label>
                  <input
                    type="number"
                    placeholder="2026"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-sm text-foreground outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-muted">
                    平台 / 导演（可选）
                  </label>
                  <input
                    type="text"
                    placeholder="PC / PS5 / 院线"
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-sm text-foreground outline-none focus:border-amber-400"
                  />
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-muted">
              英文名或副标题（可选）
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-sm text-foreground outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-muted">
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
            <label className="mb-1.5 block text-[11px] font-medium text-muted">
              快速移动到档位（手机端友好）
            </label>
            <div className="flex flex-wrap gap-1.5">
              {tiers.map((tier) => {
                const selected = targetContainerId === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setTargetContainerId(tier.id)}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-xs font-bold transition-transform",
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
                  "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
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

        <div className="flex items-center justify-between border-t border-border px-5 py-3.5">
          <button
            type="button"
            onClick={() => {
              onDelete(item.id);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-500 transition-colors hover:bg-red-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            删除作品
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border px-3.5 py-1.5 text-xs font-medium text-muted hover:text-foreground"
            >
              取消
            </button>
            <button
              type="submit"
              className="rounded-lg bg-foreground px-4 py-1.5 text-xs font-semibold text-canvas hover:opacity-90"
            >
              保存修改
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
