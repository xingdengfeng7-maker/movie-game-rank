import { toPng } from "html-to-image";
import type { ThemeMode } from "@/types/rank";

const MIN_SHARE_WIDTH = 1100;
const EXPORT_WIDE_WIDTH = 1200;
const MAX_CANVAS_HEIGHT = 12000;
const MAX_CANVAS_AREA = 48_000_000;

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

function chooseSafePixelRatio(width: number, height: number): number {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  for (const ratio of [2, 1.5, 1]) {
    if (safeH * ratio <= MAX_CANVAS_HEIGHT && safeW * safeH * ratio * ratio <= MAX_CANVAS_AREA) {
      return ratio;
    }
  }
  return 1;
}

async function waitForImages(root: HTMLElement): Promise<void> {
  const imgs = Array.from(root.querySelectorAll("img"));
  await Promise.all(
    imgs.map(async (img) => {
      if (img.complete && img.naturalWidth > 0) return;
      try {
        await img.decode();
      } catch {
        // 忽略单张解码失败，避免阻断其余导出
      }
    }),
  );
}

/**
 * 使用 html-to-image 导出高清净版 PNG：
 * - 自动忽略标记为 data-export-ignore="true" 的编辑控件与空行提示。
 * - 在移动端或窄视口下，自动将导出节点离屏克隆为 1200px 宽版排版渲染，不造成当前界面闪烁。
 * - 对超大型榜单（如 100+ 作品）自动限制 pixelRatio，防止超出浏览器 Canvas 内存上限。
 */
export async function exportBoardToPng(
  element: HTMLElement,
  title: string,
  theme: ThemeMode,
): Promise<string> {
  const backgroundColor = theme === "dark" ? "#0F1115" : "#F6F7F9";
  const rect = element.getBoundingClientRect();
  const shouldCloneWide = rect.width < MIN_SHARE_WIDTH;

  let targetNode: HTMLElement = element;
  let offscreenHost: HTMLDivElement | null = null;

  try {
    if (shouldCloneWide) {
      offscreenHost = document.createElement("div");
      offscreenHost.setAttribute("aria-hidden", "true");
      offscreenHost.className = theme === "dark" ? "dark" : "";
      Object.assign(offscreenHost.style, {
        position: "fixed",
        left: "-99999px",
        top: "0",
        width: `${EXPORT_WIDE_WIDTH}px`,
        backgroundColor,
        pointerEvents: "none",
        zIndex: "-1",
      });

      const clone = element.cloneNode(true) as HTMLElement;
      clone.style.width = `${EXPORT_WIDE_WIDTH}px`;
      // 移除导出克隆中的编辑占位与忽略节点，确保测量尺寸准确
      clone.querySelectorAll('[data-export-ignore="true"]').forEach((el) => el.remove());

      offscreenHost.appendChild(clone);
      document.body.appendChild(offscreenHost);
      await waitForImages(clone);
      // 等一帧让离屏克隆完成 Tailwind flex/wrap 排版
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
      targetNode = clone;
    }

    const tRect = targetNode.getBoundingClientRect();
    const pixelRatio = chooseSafePixelRatio(
      tRect.width || EXPORT_WIDE_WIDTH,
      tRect.height || 800,
    );

    const dataUrl = await toPng(targetNode, {
      includeQueryParams: true,
      pixelRatio,
      backgroundColor,
      filter: (node) => {
        if (!(node instanceof HTMLElement)) {
          return true;
        }
        return node.dataset.exportIgnore !== "true";
      },
    });

    const dateTag = new Date().toISOString().slice(0, 10);
    const filename = `${sanitizeFilename(title)}-${dateTag}.png`;

    const link = document.createElement("a");
    link.download = filename;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    return filename;
  } finally {
    if (offscreenHost && offscreenHost.parentNode) {
      offscreenHost.parentNode.removeChild(offscreenHost);
    }
  }
}
