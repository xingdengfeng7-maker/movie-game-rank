const imageHosts = new Set([
  "image.tmdb.org",
  "shared.fastly.steamstatic.com",
  "shared.akamai.steamstatic.com",
  "cdn.akamai.steamstatic.com",
  "store.akamai.steamstatic.com",
  "media.rawg.io",
  "lain.bgm.tv",
]);

export function allowedImageUrl(raw: string): URL | null {
  if (!raw || raw.length > 2048) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.port || url.username || url.password ||
        !imageHosts.has(url.hostname)) return null;
    return url;
  } catch {
    return null;
  }
}

export function proxyUrl(url: string): string {
  return "/api/image-proxy?url=" + encodeURIComponent(url);
}

// 旧备份可能带有外链。仅保留图片 DataURL 或校验后重新生成的同源路径。
export function localCoverUrl(raw: string): string | null {
  if (/^data:image\/[\w.+-]+(?:;charset=[\w-]+)?;base64,[a-z0-9+/]+={0,2}$/i.test(raw)) {
    return raw;
  }
  const external = raw.startsWith("/api/image-proxy?")
    ? new URLSearchParams(raw.slice(raw.indexOf("?"))).get("url")
    : raw;
  const url = external && allowedImageUrl(external);
  return url ? proxyUrl(url.href) : null;
}

// 兼容旧版 IndexedDB 中的外链，仅在显示时转换，避免改写原始记录。
export function displayCoverUrl(raw: string): string | undefined {
  if (raw.startsWith("data:image/")) return raw;
  return localCoverUrl(raw) ?? undefined;
}
