import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import React from "react";
import type { RankBoard, ThemeMode } from "@/types/rank";
import type { ExportConfig, ExportResult, ExportScale } from "@/types/export";
import { isDefaultExportConfig } from "@/lib/export-prefs";
import { computeExportLayout, resolveSafeExportScale } from "@/lib/export-layout";
import { ExportBoard } from "@/components/ExportBoard";

const MIN_SHARE_WIDTH = 1100;
const ITEMS_PER_SLICE = 24;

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

function triggerDownload(blob: Blob, title: string): string {
  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `${sanitizeFilename(title)}-${dateTag}.png`;
  const link = document.createElement("a");
  link.download = filename;
  const url = URL.createObjectURL(blob);
  try {
    link.href = url;
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    // 等浏览器接管下载再释放，避免大 PNG 常驻内存。
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return filename;
}

// html-to-image 默认逐节点复制浏览器全部计算样式。两种画布只需以下布局、文字与图像属性。
// 库会缓存第一次使用的属性表，快捷导出与预览必须使用同一份。
const EXPORT_STYLES = [
  "display", "position", "top", "right", "bottom", "left", "z-index", "box-sizing",
  "width", "height", "min-width", "max-width", "min-height", "max-height", "aspect-ratio",
  "flex-direction", "flex-wrap", "flex-grow", "flex-shrink", "flex-basis", "align-items",
  "align-self", "align-content", "justify-content", "column-gap", "row-gap",
  ...["top", "right", "bottom", "left"].flatMap((side) => [
    `margin-${side}`, `padding-${side}`, `border-${side}-width`, `border-${side}-style`, `border-${side}-color`,
  ]),
  "border-top-left-radius", "border-top-right-radius", "border-bottom-left-radius", "border-bottom-right-radius",
  "overflow-x", "overflow-y", "opacity", "transform", "transform-origin", "box-shadow",
  "background-color", "background-image", "background-clip", "object-fit", "object-position",
  "color", "font-family", "font-size", "font-weight", "font-style", "font-feature-settings",
  "line-height", "letter-spacing", "text-align", "text-shadow", "text-overflow", "white-space",
  "overflow-wrap", "word-break", "vertical-align", "appearance", "fill", "stroke", "stroke-width",
];

// 按档位分段，避免浏览器在一次 SVG 绘制中同步解码整榜高清图片。
// 各段都使用原画布的排版，只省略段外作品池的子树，空容器保留计算后的宽高。
async function renderBoard(
  node: HTMLElement,
  backgroundColor: string,
  width: number,
  height: number,
  scale: number,
) {
  const { toCanvas } = await import("html-to-image");
  const options = {
    includeQueryParams: true,
    includeStyleProperties: EXPORT_STYLES,
    skipFonts: true, // 两个画布均使用本机系统字体。
    canvasWidth: width,
    canvasHeight: height,
    pixelRatio: 1,
    backgroundColor,
    filter: (el: HTMLElement) => el.dataset?.exportIgnore !== "true",
  };
  const count = node.querySelectorAll("img").length;
  // 半倍率时切片边界可能落在半个物理像素上，整图绘制以免出现接缝。
  if (count < ITEMS_PER_SLICE * 2 || !Number.isInteger(scale)) return toCanvas(node, options);

  const origin = node.getBoundingClientRect().top;
  const lanes = Array.from(node.querySelectorAll<HTMLElement>("[data-export-items]"), (el) => ({
    el,
    top: Math.round(el.getBoundingClientRect().top - origin),
    size: el.querySelectorAll("img").length,
  }));
  const maxItems = Math.max(ITEMS_PER_SLICE, Math.ceil(count / 6));
  const cuts = [0];
  let items = 0;
  for (const lane of lanes) {
    if (items && lane.size && items + lane.size > maxItems) {
      cuts.push(lane.top);
      items = 0;
    }
    items += lane.size;
  }
  if (cuts.length === 1) return toCanvas(node, options);
  const logicalHeight = node.offsetHeight;
  cuts.push(logicalHeight);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法创建导出画布，请降低清晰度重试。");
  for (let i = 1; i < cuts.length; i++) {
    const start = cuts[i - 1];
    const end = cuts[i];
    const skipped = new Set(
      lanes.filter(({ top }) => top < start || top >= end).map(({ el }) => el),
    );
    const part = await toCanvas(node, {
      ...options,
      height: end - start,
      canvasHeight: (end - start) * scale,
      style: { height: logicalHeight + "px", transform: `translateY(-${start}px)` },
      filter: (el) => options.filter(el) && !(el.parentElement && skipped.has(el.parentElement)),
    });
    ctx.drawImage(part, 0, start * scale);
    part.width = 0;
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
  return canvas;
}

/**
 * 将已渲染的导出节点导出为高清净版 PNG（校验封面、应用安全倍率限制、自动下载）。
 */
async function exportRenderedNodeToPng(
  targetNode: HTMLElement,
  title: string,
  theme: ThemeMode,
  requestedScale: ExportScale = 2,
): Promise<ExportResult> {
  const backgroundColor = theme === "dark" ? "#0F1115" : "#F6F7F9";

  const rect = targetNode.getBoundingClientRect();
  const logicalW = Math.max(1, rect.width || targetNode.scrollWidth || 1200);
  const logicalH = Math.max(1, rect.height || targetNode.scrollHeight || 800);
  const safe = resolveSafeExportScale(logicalW, logicalH, requestedScale);

  if (safe.exceedsEvenAt1x) {
    throw new Error(safe.warning ?? "当前榜单尺寸超过浏览器安全绘图上限。");
  }

  await verifyImagesLoaded(targetNode);
  const canvas = await renderBoard(
    targetNode, backgroundColor, safe.pixelWidth, safe.pixelHeight, safe.effectiveScale,
  );
  let blob: Blob | null;
  try {
    blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  } finally {
    canvas.width = 0;
  }

  if (!blob?.size || blob.type !== "image/png") {
    throw new Error("PNG 编码失败，请降低清晰度或选择紧凑分享后重试。");
  }
  const filename = triggerDownload(blob, title);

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

/** 预览下载总是使用独立分享画布。只有宽屏、默认配置的快捷导出保留工作台宽度。 */
export async function exportBoardToPng(
  board: RankBoard,
  config: ExportConfig,
  theme: ThemeMode,
  quickTarget: HTMLElement | null,
): Promise<ExportResult> {
  if (computeExportLayout(board, config).isEmptyResult) {
    throw new Error("当前没有可导出的档位，请开启「保留空档位」或先将作品放入档位。");
  }

  // 在首次异步操作前固定桌面快照，避免导出期间切换榜单导致文件名与内容不符。
  let snapshot: HTMLElement | null = null;
  if (quickTarget && isDefaultExportConfig(config) && quickTarget.offsetWidth >= MIN_SHARE_WIDTH) {
    snapshot = quickTarget.cloneNode(true) as HTMLElement;
    snapshot.style.width = quickTarget.offsetWidth + "px";
  }
  if (!document.hidden) {
    await new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
  }

  const host = document.createElement("div");
  host.inert = true;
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
  const root = snapshot ? null : createRoot(host);
  try {
    let boardEl = snapshot;
    if (root) {
      // 明确等待提交，慢设备无需靠固定帧数猜测节点何时可测量。
      flushSync(() => root.render(React.createElement(ExportBoard, { board, config, theme })));
      boardEl = host.querySelector<HTMLElement>('[data-export-board="true"]');
    } else if (snapshot) {
      host.appendChild(snapshot);
    }
    if (!boardEl) {
      throw new Error("未能生成导出画布，请重试。");
    }

    return await exportRenderedNodeToPng(boardEl, board.title, theme, config.scale);
  } finally {
    root?.unmount();
    host.remove();
  }
}
