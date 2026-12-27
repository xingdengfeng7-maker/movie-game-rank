import { z } from "zod";
import { allowedImageUrl } from "@/lib/cover-url";
import { searchError } from "@/lib/server/search";
import type { SearchResponse, SearchResult } from "@/types/search";

const STEAM_ENDPOINT = "https://store.steampowered.com/api/storesearch/";
const BANGUMI_ENDPOINT = "https://api.bgm.tv/v0/search/subjects?limit=12";
const BANGUMI_USER_AGENT =
  "movie-game-rank/0.1 (https://github.com/xingdengfeng7-maker/movie-game-rank)";

const steamSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.number().int().positive(),
        type: z.string(),
        name: z.string(),
      }),
    )
    .default([]),
});

const bangumiSchema = z.object({
  data: z
    .array(
      z.object({
        id: z.number().int().positive(),
        name: z.string(),
        name_cn: z.string().nullish(),
        date: z.string().nullish(),
        images: z
          .object({
            large: z.string().nullish(),
            common: z.string().nullish(),
            medium: z.string().nullish(),
          })
          .nullish(),
      }),
    )
    .default([]),
});

interface SteamAppItem {
  id: number;
  name: string;
}

interface BangumiGameItem {
  id: number;
  name: string;
  nameCn: string;
  year?: number;
  covers: string[];
}

function normalizeTitle(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\s:：·\-—_'"“”‘’()（）\[\]【】!！?？,，.。®™]/g, "");
}

function steamAssets(id: number): { portrait: string[]; landscape: string[] } {
  const base = `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${id}/`;
  return {
    portrait: [base + "library_600x900_2x.jpg", base + "library_600x900.jpg"],
    landscape: [base + "header_2x.jpg", base + "header.jpg"],
  };
}

function toDirectSteamResult(app: SteamAppItem): SearchResult {
  const assets = steamAssets(app.id);
  return {
    source: "steam",
    externalId: String(app.id),
    title: app.name,
    portrait: assets.portrait,
    landscape: assets.landscape,
  };
}

async function fetchSteamGames(
  term: string,
  timeoutMs = 7000,
): Promise<SteamAppItem[]> {
  const url = new URL(STEAM_ENDPOINT);
  url.search = new URLSearchParams({
    l: "schinese",
    cc: "CN",
    term,
  }).toString();

  const response = await fetch(url, {
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    throw new Error(`Steam search failed: ${response.status}`);
  }
  const parsed = steamSchema.parse(await response.json());
  return parsed.items
    .filter((item) => item.type === "app")
    .map(({ id, name }) => ({ id, name }));
}

async function fetchBangumiGames(
  keyword: string,
  timeoutMs = 7000,
): Promise<BangumiGameItem[]> {
  const response = await fetch(BANGUMI_ENDPOINT, {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      "Content-Type": "application/json",
      "User-Agent": BANGUMI_USER_AGENT,
    },
    body: JSON.stringify({
      keyword,
      filter: { type: [4] },
    }),
  });
  if (!response.ok) {
    throw new Error(`Bangumi search failed: ${response.status}`);
  }
  const parsed = bangumiSchema.parse(await response.json());
  return parsed.data.map((item) => {
    const rawCovers = [
      item.images?.large,
      item.images?.common,
      item.images?.medium,
    ];
    const covers: string[] = [];
    for (const candidate of rawCovers) {
      if (!candidate) continue;
      const valid = allowedImageUrl(candidate);
      if (valid && !covers.includes(valid.href)) {
        covers.push(valid.href);
      }
    }
    const yearMatch = item.date?.slice(0, 4);
    const parsedYear = yearMatch ? Number(yearMatch) : NaN;
    return {
      id: item.id,
      name: item.name.trim(),
      nameCn: item.name_cn?.trim() ?? "",
      year: Number.isFinite(parsedYear) && parsedYear > 1970 ? parsedYear : undefined,
      covers,
    };
  });
}

function findMatchingSteamApp(
  bgm: BangumiGameItem,
  steamApps: SteamAppItem[],
): SteamAppItem | undefined {
  const targets = [bgm.name, bgm.nameCn]
    .map(normalizeTitle)
    .filter((s) => s.length >= 2);
  if (targets.length === 0) return undefined;

  for (const app of steamApps) {
    const normApp = normalizeTitle(app.name);
    if (targets.includes(normApp)) return app;
  }
  for (const app of steamApps) {
    const normApp = normalizeTitle(app.name);
    if (
      targets.some(
        (t) =>
          (t.length >= 4 && normApp.startsWith(t)) ||
          (normApp.length >= 4 && t.startsWith(normApp)),
      )
    ) {
      return app;
    }
  }
  return undefined;
}

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim();
  if (!query || query.length > 100) {
    return searchError("INVALID_QUERY", "请输入 1 至 100 个字符的作品名。", 400);
  }

  const isCjk = /\p{Script=Han}/u.test(query);
  const normQuery = normalizeTitle(query);

  const [steamSettled, bangumiSettled] = await Promise.allSettled([
    fetchSteamGames(query),
    fetchBangumiGames(query),
  ]);

  if (steamSettled.status === "rejected" && bangumiSettled.status === "rejected") {
    return searchError(
      "UPSTREAM_ERROR",
      "搜索服务暂不可用，请稍后重试或使用本地传图。",
      502,
    );
  }

  const directSteamApps: SteamAppItem[] =
    steamSettled.status === "fulfilled" ? steamSettled.value : [];
  const bangumiGames: BangumiGameItem[] =
    bangumiSettled.status === "fulfilled" ? bangumiSettled.value : [];

  const allSteamApps: SteamAppItem[] = [...directSteamApps];

  // 中文搜索词在 Steam 常无直接记录（例如「星际拓荒」-> Outer Wilds），最多取 3 个原名桥接补查 Steam 高清竖版封面
  if (isCjk && steamSettled.status === "fulfilled" && bangumiGames.length > 0) {
    const bridgeNames: string[] = [];
    const seenBridge = new Set<string>();
    for (const bgm of bangumiGames) {
      if (bridgeNames.length >= 3) break;
      if (!bgm.name || bgm.name === bgm.nameCn) continue;
      if (findMatchingSteamApp(bgm, allSteamApps)) continue;
      const normName = normalizeTitle(bgm.name);
      if (!normName || seenBridge.has(normName)) continue;
      seenBridge.add(normName);
      bridgeNames.push(bgm.name);
    }

    if (bridgeNames.length > 0) {
      const bridgeResults = await Promise.allSettled(
        bridgeNames.map((name) => fetchSteamGames(name, 4500)),
      );
      const seenAppIds = new Set(allSteamApps.map((app) => app.id));
      for (const res of bridgeResults) {
        if (res.status !== "fulfilled") continue;
        for (const app of res.value) {
          if (!seenAppIds.has(app.id)) {
            seenAppIds.add(app.id);
            allSteamApps.push(app);
          }
        }
      }
    }
  }

  const mergedBangumi: SearchResult[] = [];
  const consumedSteamIds = new Set<number>();

  // 优先排列中文名包含查询词的 Bangumi 条目
  const sortedBangumi = [...bangumiGames].sort((a, b) => {
    const aExact =
      normQuery &&
      (normalizeTitle(a.nameCn).includes(normQuery) ||
        normalizeTitle(a.name).includes(normQuery))
        ? 0
        : 1;
    const bExact =
      normQuery &&
      (normalizeTitle(b.nameCn).includes(normQuery) ||
        normalizeTitle(b.name).includes(normQuery))
        ? 0
        : 1;
    return aExact - bExact;
  });

  for (const bgm of sortedBangumi) {
    const matched = findMatchingSteamApp(bgm, allSteamApps);
    const title = bgm.nameCn || bgm.name;
    const subtitle =
      bgm.nameCn && bgm.name && bgm.name !== bgm.nameCn ? bgm.name : undefined;

    if (matched) {
      consumedSteamIds.add(matched.id);
      const assets = steamAssets(matched.id);
      mergedBangumi.push({
        source: "steam",
        externalId: String(matched.id),
        title,
        subtitle,
        year: bgm.year,
        portrait: [...assets.portrait, ...bgm.covers],
        landscape: [...assets.landscape, ...bgm.covers],
      });
    } else if (bgm.covers.length > 0) {
      mergedBangumi.push({
        source: "bangumi",
        externalId: `bgm-${bgm.id}`,
        title,
        subtitle,
        year: bgm.year,
        portrait: bgm.covers,
        landscape: bgm.covers,
      });
    }
  }

  const directSteamUnmerged = directSteamApps
    .filter((app) => !consumedSteamIds.has(app.id))
    .map(toDirectSteamResult);

  let ordered: SearchResult[];
  if (isCjk) {
    const directMatching = directSteamUnmerged.filter((item) =>
      normQuery ? normalizeTitle(item.title).includes(normQuery) : false,
    );
    const directOthers = directSteamUnmerged.filter(
      (item) => !directMatching.includes(item),
    );
    ordered = [...directMatching, ...mergedBangumi, ...directOthers];
  } else {
    ordered = [...directSteamApps.map(toDirectSteamResult), ...mergedBangumi];
  }

  const results: SearchResult[] = [];
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();
  for (const item of ordered) {
    if (!item.portrait.length && !item.landscape.length) continue;
    if (seenIds.has(item.externalId)) continue;
    const normTitle = normalizeTitle(item.title);
    const normSub = item.subtitle ? normalizeTitle(item.subtitle) : "";
    if (normTitle && seenTitles.has(normTitle)) continue;
    if (normSub && seenTitles.has(normSub)) continue;
    seenIds.add(item.externalId);
    if (normTitle) seenTitles.add(normTitle);
    if (normSub) seenTitles.add(normSub);
    results.push(item);
    if (results.length >= 20) break;
  }

  const unavailable = steamSettled.status === "rejected" ? "Steam"
    : bangumiSettled.status === "rejected" ? "Bangumi" : null;
  if (unavailable) {
    return Response.json({
      results,
      code: "PARTIAL_RESULTS",
      message: results.length
        ? `${unavailable} 暂不可用，仅显示其他来源的结果。`
        : `${unavailable} 暂不可用，其他来源没有匹配结果，请重试或使用本地传图。`,
    } satisfies SearchResponse);
  }
  return Response.json({ results } satisfies SearchResponse);
}
