/** 从文件名提取简洁的作品标题 */
export function extractTitleFromFilename(name: string): string {
  const withoutExt = name.replace(/\.[^/.]+$/, "").trim();
  return withoutExt || "未命名作品";
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("读取图片文件失败"));
    reader.readAsDataURL(blob);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("图片解码失败"));
    img.src = src;
  });
}

/**
 * 将本地上传或剪贴板粘贴的图片压缩为适合 IndexedDB 与 2x 导图的 DataURL
 */
export async function compressImageFileToDataUrl(
  file: File | Blob,
  maxSize = 640,
  quality = 0.85,
): Promise<string> {
  const rawUrl = await readBlobAsDataUrl(file);
  // SVG 文件直接保留矢量，避免栅格化模糊
  if (file.type === "image/svg+xml") {
    return rawUrl;
  }

  try {
    const img = await loadImage(rawUrl);
    const { naturalWidth, naturalHeight } = img;
    if (!naturalWidth || !naturalHeight) {
      return rawUrl;
    }

    const scale = Math.min(1, maxSize / Math.max(naturalWidth, naturalHeight));
    const targetW = Math.max(1, Math.round(naturalWidth * scale));
    const targetH = Math.max(1, Math.round(naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return rawUrl;
    }

    ctx.drawImage(img, 0, 0, targetW, targetH);
    const webp = canvas.toDataURL("image/webp", quality);
    if (webp.startsWith("data:image/webp")) {
      return webp;
    }
    return canvas.toDataURL("image/jpeg", quality);
  } catch {
    return rawUrl;
  }
}
