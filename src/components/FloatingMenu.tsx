"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useModalFocus } from "./ModalOverlay";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface FloatingMenuProps {
  open: boolean;
  anchorRef: React.RefObject<HTMLElement | null>;
  onClose: () => void;
  title?: string;
  align?: "left" | "right" | "auto";
  widthClass?: string;
  ariaLabel?: string;
  children: React.ReactNode;
}

const VIEWPORT_PADDING = 12;
const MOBILE_BREAKPOINT = 640;

/**
 * 视口感知浮动菜单 / 弹窗：
 * - 桌面端（>=640px）：通过 Portal 挂载到 document.body，根据锚点 getBoundingClientRect() 自动左右/上下翻转防裁切。
 * - 移动端（<640px）：自动转为底部安全区抽屉，避免任何窄屏越界或横向滚动。
 */
export function FloatingMenu({
  open,
  anchorRef,
  onClose,
  title,
  align = "auto",
  widthClass = "w-64",
  ariaLabel,
  children,
}: FloatingMenuProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; maxHeight: number }>({
    top: -9999,
    left: -9999,
    maxHeight: 520,
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.isComposing) {
        e.stopPropagation();
        onClose();
      }
    };
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (panelRef.current?.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      onClose();
    };
    document.addEventListener("keydown", handleKey);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [open, anchorRef, onClose]);

  useLayoutEffect(() => {
    if (!open || !mounted) return;

    const updatePosition = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const mobile = vw < MOBILE_BREAKPOINT;
      setIsMobile(mobile);
      if (mobile) return;

      const anchor = anchorRef.current;
      const panel = panelRef.current;
      if (!anchor || !panel) return;

      const aRect = anchor.getBoundingClientRect();
      const pRect = panel.getBoundingClientRect();
      const panelW = pRect.width || 260;
      const panelH = pRect.height || 240;

      // 水平定位：优先按 align，超出边界时自动钳制在安全间距内
      let left: number;
      if (align === "left") {
        left = aRect.left;
      } else if (align === "right") {
        left = aRect.right - panelW;
      } else {
        const spaceRight = vw - aRect.left - VIEWPORT_PADDING;
        left = spaceRight >= panelW ? aRect.left : aRect.right - panelW;
      }
      left = Math.max(VIEWPORT_PADDING, Math.min(left, vw - panelW - VIEWPORT_PADDING));

      // 垂直定位：优先向下展开，下方空间不足且上方更大时自动向上翻转
      const gap = 8;
      const spaceBelow = vh - aRect.bottom - gap - VIEWPORT_PADDING;
      const spaceAbove = aRect.top - gap - VIEWPORT_PADDING;

      let top: number;
      let maxHeight: number;
      if (spaceBelow >= panelH || spaceBelow >= spaceAbove) {
        top = aRect.bottom + gap;
        maxHeight = Math.max(160, Math.min(vh - VIEWPORT_PADDING * 2, spaceBelow));
        if (top + Math.min(panelH, maxHeight) > vh - VIEWPORT_PADDING) {
          top = Math.max(VIEWPORT_PADDING, vh - Math.min(panelH, maxHeight) - VIEWPORT_PADDING);
        }
      } else {
        maxHeight = Math.max(160, Math.min(vh - VIEWPORT_PADDING * 2, spaceAbove));
        const usedH = Math.min(panelH, maxHeight);
        top = Math.max(VIEWPORT_PADDING, aRect.top - gap - usedH);
      }

      setPos({
        top: Math.round(top),
        left: Math.round(left),
        maxHeight: Math.round(maxHeight),
      });
    };

    updatePosition();
    const raf = requestAnimationFrame(updatePosition);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, mounted, align, anchorRef, children]);

  useModalFocus(panelRef, open && mounted && isMobile);

  if (!open || !mounted) return null;

  if (isMobile) {
    return createPortal(
      <div
        data-export-ignore="true"
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px] animate-fade-in"
        onClick={onClose}
      >
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel ?? title ?? "操作菜单"}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-h-[82dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-surface px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl animate-sheet-up"
        >
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
          {title ? (
            <div className="mb-3 flex items-center justify-between border-b border-border pb-2.5">
              <h3 className="text-sm font-bold text-foreground">{title}</h3>
              <button
                type="button"
                aria-label="关闭"
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-elevated hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : null}
          {children}
        </div>
      </div>,
      document.body,
    );
  }

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-label={ariaLabel ?? title ?? "操作菜单"}
      data-export-ignore="true"
      style={{
        top: pos.top,
        left: pos.left,
        maxHeight: pos.maxHeight,
      }}
      className={cn(
        "fixed z-50 overflow-y-auto rounded-xl border border-border bg-surface shadow-2xl shadow-black/30 animate-menu-in",
        widthClass,
        pos.top === -9999 && "opacity-0 pointer-events-none",
      )}
    >
      {children}
    </div>,
    document.body,
  );
}
