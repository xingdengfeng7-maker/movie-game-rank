import type { BoardMode, RankBoard, RankItem } from "@/types/rank";
import { createBoard } from "@/lib/presets";
import { createId, svgToBase64DataUrl } from "@/lib/utils";

interface PosterSpec {
  title: string;
  english: string;
  tag: string;
  year: number;
  platform?: string;
  palette: [string, string, string];
  accent: string;
  motif: "rings" | "horizon" | "grid" | "eclipse" | "prism" | "waves";
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderMotif(motif: PosterSpec["motif"], w: number, h: number, accent: string): string {
  const cx = Math.round(w * 0.5);
  const cy = Math.round(h * 0.44);
  switch (motif) {
    case "rings":
      return `
        <circle cx="${cx}" cy="${cy}" r="${Math.round(Math.min(w, h) * 0.34)}" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="2" />
        <circle cx="${cx}" cy="${cy}" r="${Math.round(Math.min(w, h) * 0.24)}" fill="none" stroke="${accent}" stroke-opacity="0.6" stroke-width="1.5" />
        <circle cx="${cx}" cy="${cy}" r="${Math.round(Math.min(w, h) * 0.14)}" fill="${accent}" fill-opacity="0.22" />
      `;
    case "horizon":
      return `
        <circle cx="${cx}" cy="${Math.round(h * 0.42)}" r="${Math.round(Math.min(w, h) * 0.22)}" fill="${accent}" fill-opacity="0.28" />
        <line x1="0" y1="${Math.round(h * 0.55)}" x2="${w}" y2="${Math.round(h * 0.55)}" stroke="${accent}" stroke-opacity="0.45" stroke-width="2" />
        <line x1="0" y1="${Math.round(h * 0.61)}" x2="${w}" y2="${Math.round(h * 0.61)}" stroke="${accent}" stroke-opacity="0.2" stroke-width="1" />
      `;
    case "eclipse":
      return `
        <circle cx="${cx}" cy="${cy}" r="${Math.round(Math.min(w, h) * 0.24)}" fill="${accent}" fill-opacity="0.32" />
        <circle cx="${cx + Math.round(w * 0.05)}" cy="${cy - Math.round(h * 0.03)}" r="${Math.round(Math.min(w, h) * 0.22)}" fill="#0b0d12" fill-opacity="0.72" />
      `;
    case "prism":
      return `
        <polygon points="${cx},${Math.round(h * 0.22)} ${Math.round(w * 0.78)},${Math.round(h * 0.6)} ${Math.round(w * 0.22)},${Math.round(h * 0.6)}" fill="none" stroke="${accent}" stroke-opacity="0.52" stroke-width="2" />
        <polygon points="${cx},${Math.round(h * 0.31)} ${Math.round(w * 0.68)},${Math.round(h * 0.56)} ${Math.round(w * 0.32)},${Math.round(h * 0.56)}" fill="${accent}" fill-opacity="0.16" />
      `;
    case "waves":
      return `
        <path d="M 0 ${Math.round(h * 0.48)} Q ${Math.round(w * 0.25)} ${Math.round(h * 0.38)} ${cx} ${Math.round(h * 0.48)} T ${w} ${Math.round(h * 0.48)}" fill="none" stroke="${accent}" stroke-opacity="0.55" stroke-width="2" />
        <path d="M 0 ${Math.round(h * 0.55)} Q ${Math.round(w * 0.25)} ${Math.round(h * 0.45)} ${cx} ${Math.round(h * 0.55)} T ${w} ${Math.round(h * 0.55)}" fill="none" stroke="${accent}" stroke-opacity="0.28" stroke-width="1.5" />
      `;
    case "grid":
    default:
      return `
        <rect x="${Math.round(w * 0.16)}" y="${Math.round(h * 0.24)}" width="${Math.round(w * 0.68)}" height="${Math.round(h * 0.34)}" rx="12" fill="none" stroke="${accent}" stroke-opacity="0.32" stroke-width="1.5" />
        <line x1="${Math.round(w * 0.16)}" y1="${Math.round(h * 0.41)}" x2="${Math.round(w * 0.84)}" y2="${Math.round(h * 0.41)}" stroke="${accent}" stroke-opacity="0.24" stroke-width="1" />
        <line x1="${cx}" y1="${Math.round(h * 0.24)}" x2="${cx}" y2="${Math.round(h * 0.58)}" stroke="${accent}" stroke-opacity="0.24" stroke-width="1" />
      `;
  }
}

/** 生成纯本地、零跨域的电影竖版海报 / 游戏横版头图 / 通用方图 SVG 背景艺术（文字统一由卡片 HTML 层渲染，避免重影） */
export function generateStylizedCover(
  spec: PosterSpec,
  orientation: "portrait" | "landscape" | "square" = "portrait",
): string {
  const w = orientation === "landscape" ? 640 : 400;
  const h = orientation === "landscape" ? 360 : orientation === "square" ? 400 : 600;
  const [c1, c2, c3] = spec.palette;
  const safeEnglish = escapeXml(spec.english.toUpperCase());
  const safeTag = escapeXml(spec.tag.replace(/^示例·/, ""));
  const initialChar = escapeXml(spec.title.trim().slice(0, 1) || "★");
  const initialSize = orientation === "landscape" ? 112 : orientation === "square" ? 104 : 118;
  const initialY = orientation === "landscape" ? Math.round(h * 0.56) : Math.round(h * 0.52);
  const engY = orientation === "landscape" ? Math.round(h * 0.72) : Math.round(h * 0.68);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}" />
      <stop offset="52%" stop-color="${c2}" />
      <stop offset="100%" stop-color="${c3}" />
    </linearGradient>
    <linearGradient id="fade" x1="0%" y1="45%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#050608" stop-opacity="0" />
      <stop offset="100%" stop-color="#050608" stop-opacity="0.86" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)" />
  <rect width="${w}" height="${h}" fill="url(#fade)" />
  <rect x="16" y="16" width="${w - 32}" height="${h - 32}" rx="12" fill="none" stroke="#ffffff" stroke-opacity="0.12" stroke-width="1" />
  ${renderMotif(spec.motif, w, h, spec.accent)}
  <g font-family="PingFang SC, Microsoft YaHei, Noto Sans SC, sans-serif">
    <rect x="28" y="28" width="76" height="24" rx="12" fill="#000000" fill-opacity="0.36" />
    <text x="66" y="44" fill="#ffffff" fill-opacity="0.9" font-size="11" font-weight="600" text-anchor="middle" letter-spacing="1">${safeTag}</text>
    <text x="${w - 30}" y="45" fill="#ffffff" fill-opacity="0.68" font-size="13" font-weight="600" text-anchor="end">${spec.year}</text>
    <text x="${Math.round(w * 0.5)}" y="${initialY}" fill="#ffffff" fill-opacity="0.18" font-size="${initialSize}" font-weight="800" text-anchor="middle">${initialChar}</text>
    <text x="${Math.round(w * 0.5)}" y="${engY}" fill="${spec.accent}" fill-opacity="0.88" font-size="${orientation === "landscape" ? 15 : 13}" font-weight="700" text-anchor="middle" letter-spacing="3">${safeEnglish}</text>
  </g>
</svg>`;

  return svgToBase64DataUrl(svg);
}

const DEMO_MOVIES: readonly PosterSpec[] = [
  {
    title: "沙丘纪事",
    english: "DUNE CHRONICLE",
    tag: "示例·科幻",
    year: 2026,
    palette: ["#3B1D0E", "#1A120E", "#0C0A09"],
    accent: "#F59E0B",
    motif: "horizon",
  },
  {
    title: "雾港往事",
    english: "HARBOR MIST",
    tag: "示例·悬疑",
    year: 2026,
    palette: ["#10253A", "#0E1726", "#090D16"],
    accent: "#38BDF8",
    motif: "waves",
  },
  {
    title: "赤道长夜",
    english: "EQUATOR NIGHT",
    tag: "示例·剧情",
    year: 2026,
    palette: ["#3A1019", "#1E0F18", "#0B0A10"],
    accent: "#FB7185",
    motif: "eclipse",
  },
  {
    title: "星环回响",
    english: "ORBIT ECHO",
    tag: "示例·动画",
    year: 2026,
    palette: ["#1A1B41", "#11152A", "#090B14"],
    accent: "#818CF8",
    motif: "rings",
  },
  {
    title: "棱镜法庭",
    english: "PRISM TRIAL",
    tag: "示例·犯罪",
    year: 2026,
    palette: ["#14332A", "#0F1E1E", "#090F10"],
    accent: "#34D399",
    motif: "prism",
  },
  {
    title: "胶片旅人",
    english: "FILM DRIFTER",
    tag: "示例·文艺",
    year: 2026,
    palette: ["#332A16", "#1D1A12", "#0D0C0A"],
    accent: "#FBBF24",
    motif: "grid",
  },
];

const DEMO_GAMES: readonly PosterSpec[] = [
  {
    title: "余烬边境",
    english: "EMBER FRONTIER",
    tag: "示例·ARPG",
    year: 2026,
    platform: "PC / PS5",
    palette: ["#451A03", "#1F110B", "#0C0A09"],
    accent: "#FB923C",
    motif: "eclipse",
  },
  {
    title: "深空协议",
    english: "ORBIT PROTOCOL",
    tag: "示例·策略",
    year: 2026,
    platform: "PC",
    palette: ["#0C2D48", "#0E1A2B", "#070B14"],
    accent: "#38BDF8",
    motif: "rings",
  },
  {
    title: "青苔遗迹",
    english: "MOSS RELIC",
    tag: "示例·独立",
    year: 2026,
    platform: "PC / Switch",
    palette: ["#0D3326", "#0D1E19", "#070F0D"],
    accent: "#4ADE80",
    motif: "prism",
  },
  {
    title: "霓虹信使",
    english: "NEON COURIER",
    tag: "示例·动作",
    year: 2026,
    platform: "PC / PS5",
    palette: ["#3B1248", "#1B1026", "#0A0710"],
    accent: "#E879F9",
    motif: "horizon",
  },
  {
    title: "潮汐灯塔",
    english: "TIDE BEACON",
    tag: "示例·叙事",
    year: 2026,
    platform: "PC",
    palette: ["#1E293B", "#111827", "#090D16"],
    accent: "#94A3B8",
    motif: "waves",
  },
];

const DEMO_CUSTOM: readonly PosterSpec[] = [
  {
    title: "年度专辑",
    english: "ALBUM OF YEAR",
    tag: "示例·音乐",
    year: 2026,
    palette: ["#3B0764", "#1A0F28", "#09070F"],
    accent: "#C084FC",
    motif: "rings",
  },
  {
    title: "最爱长篇",
    english: "BEST NOVEL",
    tag: "示例·阅读",
    year: 2026,
    palette: ["#164E63", "#0F2430", "#090F14"],
    accent: "#22D3EE",
    motif: "grid",
  },
];

function makeItem(
  spec: PosterSpec,
  orientation: "portrait" | "landscape" | "square",
): RankItem {
  return {
    id: createId("item"),
    title: spec.title,
    subtitle: spec.english,
    year: spec.year,
    platform: spec.platform,
    coverUrl: generateStylizedCover(spec, orientation),
    source: "demo",
    createdAt: new Date().toISOString(),
  };
}

/** 创建带纯本地示例卡片的初始双模式榜单（电影 + 游戏） */
export function createInitialDemoBoards(year: number = 2026): RankBoard[] {
  const movieBoard = createBoard("movie", year);
  const movieItems = DEMO_MOVIES.map((spec) => makeItem({ ...spec, year }, "portrait"));
  for (const item of movieItems) {
    movieBoard.items[item.id] = item;
  }
  movieBoard.tiers[0].itemIds = [movieItems[0].id];
  movieBoard.tiers[1].itemIds = [movieItems[1].id];
  movieBoard.tiers[2].itemIds = [movieItems[2].id];
  movieBoard.unrankedIds = [movieItems[3].id, movieItems[4].id, movieItems[5].id];

  const gameBoard = createBoard("game", year);
  const gameItems = DEMO_GAMES.map((spec) => makeItem({ ...spec, year }, "landscape"));
  for (const item of gameItems) {
    gameBoard.items[item.id] = item;
  }
  gameBoard.tiers[0].itemIds = [gameItems[0].id];
  gameBoard.tiers[1].itemIds = [gameItems[1].id];
  gameBoard.unrankedIds = [gameItems[2].id, gameItems[3].id, gameItems[4].id];

  return [movieBoard, gameBoard];
}

/** 生成一张手动建卡用的文字海报封面 */
export function createTextPosterCover(
  title: string,
  subtitle: string,
  year: number,
  mode: BoardMode,
): string {
  const palettes: [string, string, string][] = [
    ["#1E293B", "#111827", "#090D16"],
    ["#3B1D0E", "#1A120E", "#0C0A09"],
    ["#14332A", "#0F1E1E", "#090F10"],
    ["#311B42", "#171124", "#0A0812"],
    ["#3A1019", "#1E0F18", "#0B0A10"],
  ];
  const accents = ["#60A5FA", "#F59E0B", "#34D399", "#C084FC", "#FB7185"];
  const motifs: PosterSpec["motif"][] = [
    "rings",
    "horizon",
    "grid",
    "eclipse",
    "prism",
    "waves",
  ];
  const hash = Array.from(title).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const orientation = mode === "game" ? "landscape" : mode === "custom" ? "square" : "portrait";

  return generateStylizedCover(
    {
      title: title.trim() || "未命名作品",
      english: subtitle.trim() || (mode === "game" ? "GAME CARD" : mode === "movie" ? "MOVIE CARD" : "CUSTOM CARD"),
      tag: mode === "game" ? "游戏" : mode === "movie" ? "电影" : "自定义",
      year,
      palette: palettes[hash % palettes.length],
      accent: accents[hash % accents.length],
      motif: motifs[hash % motifs.length],
    },
    orientation,
  );
}

/** 为指定模式创建一批示例卡片，供“载入示例卡片”按钮使用 */
export function createDemoCardsForMode(mode: BoardMode, year: number = 2026): RankItem[] {
  if (mode === "game") {
    return DEMO_GAMES.map((spec) => makeItem({ ...spec, year }, "landscape"));
  }
  if (mode === "custom") {
    return DEMO_CUSTOM.map((spec) => makeItem({ ...spec, year }, "square"));
  }
  return DEMO_MOVIES.slice(0, 4).map((spec) => makeItem({ ...spec, year }, "portrait"));
}
