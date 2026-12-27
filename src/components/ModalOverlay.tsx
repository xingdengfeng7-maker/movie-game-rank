"use client";

import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

// 原生搜索对话框由 showModal 隔离。其余模态层均通过 Portal 放到工作台外。
export function useModalFocus(
  ref: RefObject<HTMLElement | null>,
  enabled: boolean,
  onClose?: () => void,
) {
  useLayoutEffect(() => {
    const panel = ref.current;
    if (!enabled || !panel) return;
    const trigger = document.activeElement;
    const studio = document.querySelector<HTMLElement>("[data-studio-root]");
    const background = studio && !studio.contains(panel) ? studio : null;
    const root = document.documentElement;
    const overflow = root.style.overflowY;
    root.style.overflowY = "hidden";
    if (background) background.inert = true;
    if (!panel.contains(trigger)) {
      panel.querySelector<HTMLElement>("button:enabled")?.focus({ preventScroll: true });
    }
    return () => {
      root.style.overflowY = overflow;
      if (background) background.inert = false;
      if (trigger instanceof HTMLElement && trigger.isConnected) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [enabled, ref]);

  useLayoutEffect(() => {
    if (!enabled) return;
    function handleKey(e: KeyboardEvent) {
      const panel = ref.current;
      if (!panel || e.defaultPrevented || e.isComposing) return;
      if (e.key === "Escape" && onClose) {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const controls = Array.from(panel.querySelectorAll<HTMLElement>(
        "button, input, textarea, select, a[href], [tabindex]",
      )).filter(el => el.tabIndex >= 0 && !el.matches(":disabled") && el.getClientRects().length);
      const first = controls[0];
      const last = controls[controls.length - 1];
      const active = document.activeElement;
      if (!panel.contains(active) || active === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [enabled, ref, onClose]);
}

export function ModalOverlay({ children, onClose, className, cropping = false }: {
  children: ReactNode;
  onClose: () => void;
  className: string;
  cropping?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const wasCropping = useRef(false);
  useModalFocus(ref, true, onClose);

  // 裁剪和编辑在同一层切换，退出裁剪时回到原按钮，保留未提交的编辑。
  useLayoutEffect(() => {
    if (cropping || wasCropping.current) {
      ref.current?.querySelector<HTMLElement>(cropping ? "button" : "[data-crop-trigger]")?.focus();
    }
    wasCropping.current = cropping;
  }, [cropping]);

  return createPortal(
    <div ref={ref} data-export-ignore="true" className={className} onClick={onClose}>
      {children}
    </div>,
    document.body,
  );
}
