import { toPng } from "html-to-image";
import type { ThemeMode } from "@/types/rank";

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
 * 使用 html-to-image 导出 2x 高清净版 PNG：
 * 自动忽略标记为 data-export-ignore="true" 的编辑控件与空行提示。
 */
export async function exportBoardToPng(
  element: HTMLElement,
  title: string,
  theme: ThemeMode,
): Promise<string> {
  const backgroundColor = theme === "dark" ? "#0F1115" : "#F6F7F9";
  const dataUrl = await toPng(element, {
    includeQueryParams: true,
    pixelRatio: 2,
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
}
