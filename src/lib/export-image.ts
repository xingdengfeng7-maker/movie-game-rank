import { toPng } from "html-to-image";
import { createRoot } from "react-dom/client";
import React from "react";
import type { RankBoard, ThemeMode } from "@/types/rank";
import type { ExportConfig, ExportResult, ExportScale } from "@/types/export";
import { resolveSafeExportScale } from "@/lib/export-layout";
import { ExportBoard } from "@/components/ExportBoard";

const MIN_SHARE_WIDTH = 1100;

function sanitizeFilename(raw: string): string {
  return (
    raw
      .replace(/[\\/:*?"<>|]/g, "-")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 60)
      .replace(/^-|-$/g, "") || "movie-game-rank"
  );
}

/**
 * 严格校验导出节点中所有 <img> 是否成功加载解码。
 * 任一封面解码失败时抛出明确中文错误，避免静默导出空白卡片。
 */
export async function verifyImagesLoaded(root: HTMLElement): Promise<void> {
  const imgs = Array.from(root.querySelectorAll("img"));
  const failed: string[] = [];

  await Promise.all(
    imgs.map(async (img) => {
      if (img.complete && img.naturalWidth > 0) return;
      try {
        await img.decode();
        if (img.naturalWidth <= 0) {
          failed.push(img.alt || "未命名作品");
        }
      } catch {
        failed.push(img.alt || "未命名作品");
      }
    }),
  );

  if (failed.length > 0) {
    const sample = failed.slice(0, 3).join("、");
    const suffix = failed.length > 3 ? ` 等 ${failed.length} 项` : "";
    throw new Error(`导出中止：封面解码失败（${sample}${suffix}），请更换封面后重试。`);
  }
}

function triggerDownload(dataUrl: string, title: string): string {
  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `${sanitizeFilename(title)}-${dateTag}.png`;
  const link = document.createElement("a");
  link.download = filename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return filename;
}

/**
 * 将已渲染的导出节点导出为高清净版 PNG（校验封面、应用安全倍率限制、自动下载）。
 */
export async function exportRenderedNodeToPng(
  targetNode: HTMLElement,
  title: string,
  theme: ThemeMode,
  requestedScale: ExportScale = 2,
): Promise<ExportResult> {
  const backgroundColor = theme === "dark" ? "#0F1115" : "#F6F7F9";
  await verifyImagesLoaded(targetNode);

  const rect = targetNode.getBoundingClientRect();
  const logicalW = Math.max(1, rect.width || targetNode.scrollWidth || 1200);
  const logicalH = Math.max(1, rect.height || targetNode.scrollHeight || 800);
  const safe = resolveSafeExportScale(logicalW, logicalH, requestedScale);

  if (safe.exceedsEvenAt1x) {
    throw new Error(safe.warning ?? "当前榜单尺寸超过浏览器安全绘图上限。");
  }

  const dataUrl = await toPng(targetNode, {
    includeQueryParams: true,
    pixelRatio: safe.effectiveScale,
    backgroundColor,
    filter: (node) => {
      if (!(node instanceof HTMLElement)) {
        return true;
      }
      return node.dataset.exportIgnore !== "true";
    },
  });

  const filename = triggerDownload(dataUrl, title);

  return {
    filename,
    width: safe.pixelWidth,
    height: safe.pixelHeight,
    requestedScale,
    effectiveScale: safe.effectiveScale,
    downgraded: safe.downgraded,
    warning: safe.warning,
  };
}

/**
 * 使用独立 <ExportBoard> 在离屏容器内按指定 ExportConfig 渲染并导出 PNG。
 * 保证移动端与桌面端在相同配置下输出完全一致的排版与分辨率，并在结束后彻底清理离屏节点。
 */
export async function exportConfiguredBoardToPng(
  board: RankBoard,
  config: ExportConfig,
  theme: ThemeMode,
): Promise<ExportResult> {
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.setAttribute("data-export-offscreen", "true");
  Object.assign(host.style, {
    position: "fixed",
    left: "-99999px",
    top: "0",
    pointerEvents: "none",
    zIndex: "-1",
  });
  document.body.appendChild(host);
  const root = createRoot(host);

  try {
    root.render(
      React.createElement(ExportBoard, {
        board,
        config,
        theme,
      }),
    );

    // 等待 React 提交与浏览器完成一帧布局
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));

    const boardEl = host.querySelector<HTMLElement>('[data-export-board="true"]');
    if (!boardEl) {
      throw new Error("未能生成导出画布，请重试。");
    }

    return await exportRenderedNodeToPng(boardEl, board.title, theme, config.scale);
  } finally {
    root.unmount();
    if (host.parentNode) {
      host.parentNode.removeChild(host);
    }
  }
}

/**
 * 桌面默认一键导出（保留现有实时 DOM 2x 导出尺寸与像素一致性）。
 * 窄屏视口自动走独立 <ExportBoard> 离屏宽版导出。
 */
export async function exportBoardToPng(
  element: HTMLElement,
  title: string,
  theme: ThemeMode,
  boardForWideFallback?: RankBoard,
  config?: ExportConfig,
): Promise<ExportResult> {
  const rect = element.getBoundingClientRect();
  if (rect.width < MIN_SHARE_WIDTH && boardForWideFallback && config) {
    return exportConfiguredBoardToPng(boardForWideFallback, config, theme);
  }

  return exportRenderedNodeToPng(element, title, theme, config?.scale ?? 2);
}
