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
  strict = false,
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
      throw new Error("图片尺寸无效");
    }

    const scale = Math.min(1, maxSize / Math.max(naturalWidth, naturalHeight));
    const targetW = Math.max(1, Math.round(naturalWidth * scale));
    const targetH = Math.max(1, Math.round(naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("无法压缩封面");
    }

    ctx.drawImage(img, 0, 0, targetW, targetH);
    const webp = canvas.toDataURL("image/webp", quality);
    if (webp.startsWith("data:image/webp")) {
      return webp;
    }
    const jpeg = canvas.toDataURL("image/jpeg", quality);
    if (!jpeg.startsWith("data:image/jpeg")) throw new Error("无法编码封面");
    return jpeg;
  } catch (error) {
    if (strict) throw error;
    return rawUrl;
  }
}

export async function cropCover(
  src: string,
  area: { x: number; y: number; width: number; height: number },
): Promise<string> {
  const image = await loadImage(src);
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1280 / Math.max(area.width, area.height));
  canvas.width = Math.max(1, Math.round(area.width * scale));
  canvas.height = Math.max(1, Math.round(area.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法裁剪封面");
  ctx.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/webp", 0.92);
}
