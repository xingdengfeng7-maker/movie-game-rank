"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface TooltipProps {
  label: string;
  children: React.ReactElement<{
    onMouseEnter?: React.MouseEventHandler;
    onMouseLeave?: React.MouseEventHandler;
    onFocus?: React.FocusEventHandler;
    onBlur?: React.FocusEventHandler;
    onClick?: React.MouseEventHandler;
  }>;
  delay?: number;
}

/**
 * 轻量 Portal Tooltip：
 * - 仅在支持 hover 的桌面端生效，手机端不依赖悬停。
 * - 自动贴合视口安全边界，不进入 PNG 导出区域。
 */
export function Tooltip({ label, children, delay = 320 }: TooltipProps) {
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: -9999, left: -9999 });

  const canHover = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const scheduleShow = () => {
    if (!label || !canHover()) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setOpen(true), delay);
  };

  const hide = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setOpen(false);
  };

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !tipRef.current) return;
    const tRect = triggerRef.current.getBoundingClientRect();
    const pRect = tipRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 8;

    let left = tRect.left + tRect.width / 2 - pRect.width / 2;
    left = Math.max(pad, Math.min(left, vw - pRect.width - pad));

    let top = tRect.top - pRect.height - 6;
    if (top < pad) {
      top = Math.min(vh - pRect.height - pad, tRect.bottom + 6);
    }

    setPos({ top: Math.round(top), left: Math.round(left) });
  }, [open, label]);

  return (
    <>
      <span
        ref={triggerRef}
        className="inline-flex"
        onMouseEnter={scheduleShow}
        onMouseLeave={hide}
        onFocus={scheduleShow}
        onBlur={hide}
        onPointerDown={hide}
      >
        {children}
      </span>
      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={tipRef}
              role="tooltip"
              data-export-ignore="true"
              style={{ top: pos.top, left: pos.left }}
              className="pointer-events-none fixed z-[60] max-w-[260px] whitespace-nowrap rounded-lg border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-foreground shadow-lg animate-fade-in"
            >
              {label}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
