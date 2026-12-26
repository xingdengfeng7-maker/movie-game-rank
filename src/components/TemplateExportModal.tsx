"use client";

import React, { useEffect, useState } from "react";
import { Package, ShieldCheck, Shuffle, Subtitles, X } from "lucide-react";
import type { TemplateExportOptions } from "@/types/rank";
import { DEFAULT_TEMPLATE_EXPORT_OPTIONS } from "@/lib/presets";
import { cn } from "@/lib/utils";

interface TemplateExportModalProps {
  open: boolean;
  boardTitle: string;
  itemCount: number;
  onClose: () => void;
  onConfirm: (options: TemplateExportOptions) => void;
}

export function TemplateExportModal({
  open,
  boardTitle,
  itemCount,
  onClose,
  onConfirm,
}: TemplateExportModalProps) {
  const [options, setOptions] = useState<TemplateExportOptions>(
    DEFAULT_TEMPLATE_EXPORT_OPTIONS,
  );

  useEffect(() => {
    if (open) {
      setOptions(DEFAULT_TEMPLATE_EXPORT_OPTIONS);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const toggle = (key: keyof TemplateExportOptions) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const rows: {
    key: keyof TemplateExportOptions;
    icon: React.ReactNode;
    title: string;
    desc: string;
  }[] = [
    {
      key: "stripNotes",
      icon: <ShieldCheck className="h-4 w-4 text-emerald-500" />,
      title: "移除作品个人备注",
      desc: "防止分享模板时带出你的主观短评（推荐开启）",
    },
    {
      key: "shuffleItems",
      icon: <Shuffle className="h-4 w-4 text-amber-500" />,
      title: "随机打乱待排作品顺序",
      desc: "消除原榜单从高到低的排序暗示（推荐开启）",
    },
    {
      key: "resetSubtitle",
      icon: <Subtitles className="h-4 w-4 text-sky-500" />,
      title: "重置个人副标题",
      desc: "将包含个人评价的副标题恢复为默认引导语",
    },
  ];

  return (
    <div
      data-export-ignore="true"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="导出分享模板包"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-t-2xl border border-border bg-surface shadow-2xl sm:rounded-2xl pb-[max(0rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-500 dark:text-amber-400">
              <Package className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">导出分享模板包</h2>
              <p className="text-[11px] text-muted">
                共 {itemCount} 项作品 · 不会修改当前正在编辑的榜单
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="关闭"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-elevated hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5 p-5">
          <p className="mb-1 text-xs leading-relaxed text-muted">
            将「<span className="font-medium text-foreground">{boardTitle}</span>
            」清空排名后打包为 JSON，其他人导入即可直接拖动排自己的榜单。
          </p>

          {rows.map((row) => {
            const checked = options[row.key];
            return (
              <label
                key={row.key}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
                  checked
                    ? "border-foreground/25 bg-surface-elevated/80"
                    : "border-border bg-canvas/40 hover:bg-surface-elevated/40",
                )}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(row.key)}
                  className="mt-0.5 h-4 w-4 rounded accent-amber-500"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {row.icon}
                    <span className="text-xs font-semibold text-foreground">
                      {row.title}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-muted">
                    {row.desc}
                  </p>
                </div>
              </label>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border px-3.5 py-1.5 text-xs font-medium text-muted hover:text-foreground"
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(options);
              onClose();
            }}
            className="rounded-lg bg-foreground px-4 py-1.5 text-xs font-semibold text-canvas transition-opacity hover:opacity-90"
          >
            导出模板包 JSON
          </button>
        </div>
      </div>
    </div>
  );
}
