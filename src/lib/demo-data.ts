import type { BoardMode, RankBoard, RankItem } from "@/types/rank";
import { createBoard, getCurrentYear } from "@/lib/presets";
import { createId, svgToBase64DataUrl } from "@/lib/utils";

type PosterMotif =
  | "planet"
  | "mountains"
  | "architecture"
  | "eclipse"
  | "waves"
  | "perspective"
  | "forest"
  | "silhouette"
  | "bauhaus"
  | "horizon";

interface PosterSpec {
  title: string;
  english: string;
  tag: string;
  year: number;
  platform?: string;
  palette: [string, string, string];
  accent: string;
  secondary?: string;
  motif: PosterMotif;
}

/** 初始示例榜单固定分布（共 23 项：已排 18 项，待排 5 项） */
export const DEMO_DISTRIBUTION = {
  tierCounts: [4, 5, 4, 3, 2],
  rankedCount: 18,
  unrankedCount: 5,
  totalCount: 23,
} as const;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderMotif(
  motif: PosterMotif,
  w: number,
  h: number,
  accent: string,
  secondary: string,
): string {
  const cx = Math.round(w * 0.5);
  const cy = Math.round(h * 0.43);
  const u = Math.min(w, h);

  switch (motif) {
    case "planet":
      return `
        <circle cx="${Math.round(w * 0.72)}" cy="${Math.round(h * 0.22)}" r="${Math.round(u * 0.045)}" fill="${secondary}" fill-opacity="0.85" />
        <ellipse cx="${cx}" cy="${cy}" rx="${Math.round(u * 0.4)}" ry="${Math.round(u * 0.11)}" fill="none" stroke="${accent}" stroke-opacity="0.5" stroke-width="5" transform="rotate(-18 ${cx} ${cy})" />
        <circle cx="${cx}" cy="${cy}" r="${Math.round(u * 0.22)}" fill="${accent}" />
        <path d="M ${cx - Math.round(u * 0.22)} ${cy} A ${Math.round(u * 0.22)} ${Math.round(u * 0.22)} 0 0 0 ${cx + Math.round(u * 0.22)} ${cy} Z" fill="#090c12" fill-opacity="0.4" transform="rotate(-18 ${cx} ${cy})" />
        <path d="M ${cx - Math.round(u * 0.4)} ${cy} A ${Math.round(u * 0.4)} ${Math.round(u * 0.11)} 0 0 0 ${cx + Math.round(u * 0.4)} ${cy}" fill="none" stroke="${secondary}" stroke-opacity="0.88" stroke-width="5" transform="rotate(-18 ${cx} ${cy})" />
      `;
    case "mountains":
      return `
        <circle cx="${Math.round(w * 0.68)}" cy="${Math.round(h * 0.27)}" r="${Math.round(u * 0.13)}" fill="${secondary}" fill-opacity="0.85" />
        <polygon points="0,${Math.round(h * 0.72)} ${Math.round(w * 0.28)},${Math.round(h * 0.36)} ${Math.round(w * 0.62)},${Math.round(h * 0.72)}" fill="${accent}" fill-opacity="0.55" />
        <polygon points="${Math.round(w * 0.34)},${Math.round(h * 0.72)} ${Math.round(w * 0.72)},${Math.round(h * 0.3)} ${w},${Math.round(h * 0.72)}" fill="${accent}" fill-opacity="0.85" />
        <polygon points="${Math.round(w * 0.15)},${Math.round(h * 0.78)} ${Math.round(w * 0.5)},${Math.round(h * 0.48)} ${Math.round(w * 0.92)},${Math.round(h * 0.78)}" fill="#0b0f17" fill-opacity="0.62" />
      `;
    case "architecture":
      return `
        <rect x="${Math.round(w * 0.14)}" y="${Math.round(h * 0.2)}" width="${Math.round(w * 0.28)}" height="${Math.round(h * 0.54)}" fill="${accent}" fill-opacity="0.72" />
        <rect x="${Math.round(w * 0.38)}" y="${Math.round(h * 0.3)}" width="${Math.round(w * 0.26)}" height="${Math.round(h * 0.44)}" fill="${secondary}" fill-opacity="0.88" />
        <rect x="${Math.round(w * 0.58)}" y="${Math.round(h * 0.14)}" width="${Math.round(w * 0.26)}" height="${Math.round(h * 0.6)}" fill="#0b0f17" fill-opacity="0.58" />
        <path d="M ${Math.round(w * 0.42)} ${Math.round(h * 0.74)} V ${Math.round(h * 0.54)} A ${Math.round(w * 0.09)} ${Math.round(w * 0.09)} 0 0 1 ${Math.round(w * 0.6)} ${Math.round(h * 0.54)} V ${Math.round(h * 0.74)} Z" fill="${accent}" fill-opacity="0.9" />
      `;
    case "eclipse":
      return `
        <circle cx="${cx}" cy="${cy}" r="${Math.round(u * 0.31)}" fill="${accent}" fill-opacity="0.22" />
        <circle cx="${cx}" cy="${cy}" r="${Math.round(u * 0.23)}" fill="${secondary}" fill-opacity="0.92" />
        <circle cx="${cx + Math.round(u * 0.04)}" cy="${cy - Math.round(u * 0.025)}" r="${Math.round(u * 0.215)}" fill="#0b0e14" />
        <line x1="0" y1="${Math.round(h * 0.68)}" x2="${w}" y2="${Math.round(h * 0.68)}" stroke="${accent}" stroke-opacity="0.55" stroke-width="2" />
      `;
    case "waves":
      return `
        <circle cx="${Math.round(w * 0.5)}" cy="${Math.round(h * 0.3)}" r="${Math.round(u * 0.14)}" fill="${secondary}" fill-opacity="0.85" />
        <path d="M 0 ${Math.round(h * 0.48)} Q ${Math.round(w * 0.25)} ${Math.round(h * 0.37)} ${cx} ${Math.round(h * 0.48)} T ${w} ${Math.round(h * 0.48)} V ${h} H 0 Z" fill="${accent}" fill-opacity="0.5" />
        <path d="M 0 ${Math.round(h * 0.57)} Q ${Math.round(w * 0.25)} ${Math.round(h * 0.48)} ${cx} ${Math.round(h * 0.57)} T ${w} ${Math.round(h * 0.57)} V ${h} H 0 Z" fill="${accent}" fill-opacity="0.82" />
        <path d="M 0 ${Math.round(h * 0.67)} Q ${Math.round(w * 0.3)} ${Math.round(h * 0.59)} ${cx} ${Math.round(h * 0.67)} T ${w} ${Math.round(h * 0.67)} V ${h} H 0 Z" fill="#090c12" fill-opacity="0.55" />
      `;
    case "perspective":
      return `
        <rect x="0" y="${Math.round(h * 0.48)}" width="${w}" height="${Math.round(h * 0.52)}" fill="${accent}" fill-opacity="0.16" />
        <line x1="0" y1="${Math.round(h * 0.48)}" x2="${w}" y2="${Math.round(h * 0.48)}" stroke="${secondary}" stroke-width="2.5" stroke-opacity="0.9" />
        <line x1="${cx}" y1="${Math.round(h * 0.48)}" x2="0" y2="${Math.round(h * 0.96)}" stroke="${accent}" stroke-width="2" stroke-opacity="0.7" />
        <line x1="${cx}" y1="${Math.round(h * 0.48)}" x2="${Math.round(w * 0.22)}" y2="${h}" stroke="${accent}" stroke-width="2" stroke-opacity="0.7" />
        <line x1="${cx}" y1="${Math.round(h * 0.48)}" x2="${Math.round(w * 0.5)}" y2="${h}" stroke="${accent}" stroke-width="2" stroke-opacity="0.7" />
        <line x1="${cx}" y1="${Math.round(h * 0.48)}" x2="${Math.round(w * 0.78)}" y2="${h}" stroke="${accent}" stroke-width="2" stroke-opacity="0.7" />
        <line x1="${cx}" y1="${Math.round(h * 0.48)}" x2="${w}" y2="${Math.round(h * 0.96)}" stroke="${accent}" stroke-width="2" stroke-opacity="0.7" />
        <line x1="0" y1="${Math.round(h * 0.56)}" x2="${w}" y2="${Math.round(h * 0.56)}" stroke="${accent}" stroke-width="1.5" stroke-opacity="0.45" />
        <line x1="0" y1="${Math.round(h * 0.66)}" x2="${w}" y2="${Math.round(h * 0.66)}" stroke="${accent}" stroke-width="2" stroke-opacity="0.55" />
        <polygon points="${cx},${Math.round(h * 0.2)} ${Math.round(cx + u * 0.17)},${Math.round(h * 0.45)} ${Math.round(cx - u * 0.17)},${Math.round(h * 0.45)}" fill="${secondary}" fill-opacity="0.88" />
      `;
    case "forest":
      return `
        <circle cx="${cx}" cy="${Math.round(h * 0.34)}" r="${Math.round(u * 0.2)}" fill="${secondary}" fill-opacity="0.82" />
        <polygon points="${Math.round(w * 0.18)},${Math.round(h * 0.76)} ${Math.round(w * 0.28)},${Math.round(h * 0.32)} ${Math.round(w * 0.38)},${Math.round(h * 0.76)}" fill="#0c1512" fill-opacity="0.82" />
        <polygon points="${Math.round(w * 0.4)},${Math.round(h * 0.76)} ${Math.round(w * 0.52)},${Math.round(h * 0.26)} ${Math.round(w * 0.64)},${Math.round(h * 0.76)}" fill="${accent}" fill-opacity="0.65" />
        <polygon points="${Math.round(w * 0.62)},${Math.round(h * 0.76)} ${Math.round(w * 0.74)},${Math.round(h * 0.36)} ${Math.round(w * 0.86)},${Math.round(h * 0.76)}" fill="#0c1512" fill-opacity="0.88" />
        <rect x="0" y="${Math.round(h * 0.68)}" width="${w}" height="${Math.round(h * 0.32)}" fill="#09100e" fill-opacity="0.72" />
      `;
    case "silhouette":
      return `
        <circle cx="${cx}" cy="${Math.round(h * 0.36)}" r="${Math.round(u * 0.28)}" fill="${accent}" fill-opacity="0.82" />
        <circle cx="${cx}" cy="${Math.round(h * 0.42)}" r="${Math.round(u * 0.085)}" fill="#0d0f14" />
        <path d="M ${Math.round(w * 0.26)} ${Math.round(h * 0.82)} Q ${cx} ${Math.round(h * 0.47)} ${Math.round(w * 0.74)} ${Math.round(h * 0.82)} Z" fill="#0d0f14" />
        <path d="M ${Math.round(w * 0.32)} ${Math.round(h * 0.24)} L ${Math.round(w * 0.68)} ${Math.round(h * 0.24)}" stroke="${secondary}" stroke-width="3" stroke-opacity="0.85" />
      `;
    case "bauhaus":
      return `
        <rect x="${Math.round(w * 0.14)}" y="${Math.round(h * 0.18)}" width="${Math.round(u * 0.34)}" height="${Math.round(u * 0.34)}" fill="${accent}" fill-opacity="0.88" />
        <circle cx="${Math.round(w * 0.62)}" cy="${Math.round(h * 0.44)}" r="${Math.round(u * 0.22)}" fill="${secondary}" fill-opacity="0.9" />
        <polygon points="${Math.round(w * 0.18)},${Math.round(h * 0.7)} ${Math.round(w * 0.56)},${Math.round(h * 0.7)} ${Math.round(w * 0.37)},${Math.round(h * 0.44)}" fill="#0f1115" fill-opacity="0.72" />
        <rect x="${Math.round(w * 0.58)}" y="${Math.round(h * 0.18)}" width="${Math.round(w * 0.28)}" height="12" fill="#ffffff" fill-opacity="0.72" />
      `;
    case "horizon":
    default:
      return `
        <circle cx="${cx}" cy="${Math.round(h * 0.46)}" r="${Math.round(u * 0.24)}" fill="${accent}" fill-opacity="0.9" />
        <rect x="0" y="${Math.round(h * 0.48)}" width="${w}" height="${Math.round(h * 0.52)}" fill="#0d1118" fill-opacity="0.64" />
        <line x1="${Math.round(w * 0.16)}" y1="${Math.round(h * 0.54)}" x2="${Math.round(w * 0.84)}" y2="${Math.round(h * 0.54)}" stroke="${secondary}" stroke-opacity="0.75" stroke-width="3" />
        <line x1="${Math.round(w * 0.24)}" y1="${Math.round(h * 0.61)}" x2="${Math.round(w * 0.76)}" y2="${Math.round(h * 0.61)}" stroke="${secondary}" stroke-opacity="0.48" stroke-width="2" />
        <line x1="${Math.round(w * 0.34)}" y1="${Math.round(h * 0.68)}" x2="${Math.round(w * 0.66)}" y2="${Math.round(h * 0.68)}" stroke="${secondary}" stroke-opacity="0.28" stroke-width="1.5" />
      `;
  }
}

/** 生成纯本地、高辨识度原创几何插画 SVG 海报（文字标题统一由卡片 HTML 层渲染） */
export function generateStylizedCover(
  spec: PosterSpec,
  orientation: "portrait" | "landscape" | "square" = "portrait",
): string {
  const w = orientation === "landscape" ? 640 : 400;
  const h = orientation === "landscape" ? 360 : orientation === "square" ? 400 : 600;
  const [c1, c2, c3] = spec.palette;
  const secondary = spec.secondary ?? "#F8FAFC";
  const safeEnglish = escapeXml(spec.english.toUpperCase());
  const safeTag = escapeXml(spec.tag.replace(/^示例·/, ""));
  const engY = orientation === "landscape" ? Math.round(h * 0.78) : Math.round(h * 0.78);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}" />
      <stop offset="55%" stop-color="${c2}" />
      <stop offset="100%" stop-color="${c3}" />
    </linearGradient>
    <linearGradient id="fade" x1="0%" y1="54%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#050608" stop-opacity="0" />
      <stop offset="100%" stop-color="#050608" stop-opacity="0.82" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)" />
  ${renderMotif(spec.motif, w, h, spec.accent, secondary)}
  <rect width="${w}" height="${h}" fill="url(#fade)" />
  <rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="10" fill="none" stroke="#ffffff" stroke-opacity="0.18" stroke-width="1" />
  <g font-family="PingFang SC, Microsoft YaHei, Noto Sans SC, sans-serif">
    <rect x="24" y="24" width="68" height="22" rx="11" fill="#000000" fill-opacity="0.45" />
    <text x="58" y="39" fill="#ffffff" fill-opacity="0.94" font-size="11" font-weight="600" text-anchor="middle">${safeTag}</text>
    <text x="${w - 26}" y="40" fill="#ffffff" fill-opacity="0.8" font-size="12" font-weight="700" text-anchor="end">${spec.year}</text>
    <text x="${Math.round(w * 0.5)}" y="${engY}" fill="#ffffff" fill-opacity="0.72" font-size="${orientation === "landscape" ? 13 : 11}" font-weight="700" text-anchor="middle" letter-spacing="2.4">${safeEnglish}</text>
  </g>
</svg>`;

  return svgToBase64DataUrl(svg);
}

// 23 部原创虚构电影：索引 0-3 夯 / 4-8 顶级 / 9-12 人上人 / 13-15 NPC / 16-17 拉完了 / 18-22 待排池
const DEMO_MOVIES: readonly Omit<PosterSpec, "year">[] = [
  // 夯 (4)
  { title: "沙丘纪事", english: "DUNE CHRONICLE", tag: "科幻", palette: ["#8A3F16", "#3E1B0C", "#120B08"], accent: "#F59E0B", secondary: "#FDE68A", motif: "horizon" },
  { title: "雾港往事", english: "HARBOR MIST", tag: "悬疑", palette: ["#1B4D75", "#0E2840", "#08121E"], accent: "#38BDF8", secondary: "#BAE6FD", motif: "waves" },
  { title: "赤道长夜", english: "EQUATOR NIGHT", tag: "剧情", palette: ["#7A1D35", "#35101F", "#12090D"], accent: "#FB7185", secondary: "#FECDD3", motif: "eclipse" },
  { title: "星环回响", english: "ORBIT ECHO", tag: "太空", palette: ["#313380", "#191C4A", "#0B0D20"], accent: "#818CF8", secondary: "#E0E7FF", motif: "planet" },
  // 顶级 (5)
  { title: "棱镜法庭", english: "PRISM TRIAL", tag: "犯罪", palette: ["#14614B", "#0C3128", "#071412"], accent: "#34D399", secondary: "#A7F3D0", motif: "bauhaus" },
  { title: "北境公路", english: "NORTH HIGHWAY", tag: "公路", palette: ["#2E4B63", "#1A293A", "#0B1119"], accent: "#60A5FA", secondary: "#FDE047", motif: "mountains" },
  { title: "钟塔守望", english: "CLOCK TOWER", tag: "奇幻", palette: ["#563473", "#2A1B3D", "#120C1A"], accent: "#C084FC", secondary: "#F5D0FE", motif: "architecture" },
  { title: "松林来信", english: "PINE LETTER", tag: "文艺", palette: ["#234D3A", "#132920", "#0A1410"], accent: "#4ADE80", secondary: "#FEF08A", motif: "forest" },
  { title: "白夜列车", english: "WHITE EXPRESS", tag: "惊悚", palette: ["#374A67", "#1C2638", "#0C1018"], accent: "#93C5FD", secondary: "#F8FAFC", motif: "perspective" },
  // 人上人 (4)
  { title: "余音剧场", english: "ENCORE STAGE", tag: "歌舞", palette: ["#702769", "#341436", "#140A16"], accent: "#E879F9", secondary: "#FBCFE8", motif: "silhouette" },
  { title: "夏至泳池", english: "SOLSTICE POOL", tag: "动画", palette: ["#0E6A7C", "#0D3847", "#081720"], accent: "#22D3EE", secondary: "#FED7AA", motif: "waves" },
  { title: "红砖寓所", english: "BRICK MANOR", tag: "剧情", palette: ["#6E3024", "#361914", "#150C0A"], accent: "#FB923C", secondary: "#FDE68A", motif: "architecture" },
  { title: "纸鸢纪年", english: "KITE ALMANAC", tag: "家庭", palette: ["#75551A", "#382910", "#141008"], accent: "#FBBF24", secondary: "#FEF3C7", motif: "bauhaus" },
  // NPC (3)
  { title: "末班电梯", english: "LAST ELEVATOR", tag: "悬疑", palette: ["#364152", "#1E2530", "#0F131A"], accent: "#94A3B8", secondary: "#E2E8F0", motif: "perspective" },
  { title: "云端旅舍", english: "CLOUD HOSTEL", tag: "喜剧", palette: ["#2B545E", "#182F36", "#0D171C"], accent: "#2DD4BF", secondary: "#CCFBF1", motif: "mountains" },
  { title: "旧街电台", english: "OLD RADIO", tag: "文艺", palette: ["#4A4035", "#27221C", "#13100E"], accent: "#D6B28E", secondary: "#FEF3C7", motif: "horizon" },
  // 拉完了 (2)
  { title: "迷失信号", english: "LOST SIGNAL", tag: "科幻", palette: ["#3D2F3F", "#211A24", "#100D12"], accent: "#A78BFA", secondary: "#DDD6FE", motif: "eclipse" },
  { title: "雨夜回声", english: "RAIN ECHO", tag: "爱情", palette: ["#2A3A47", "#18222B", "#0D1218"], accent: "#64748B", secondary: "#CBD5E1", motif: "silhouette" },
  // 待排池 (5)
  { title: "胶片旅人", english: "FILM DRIFTER", tag: "文艺", palette: ["#6E541A", "#36280E", "#141008"], accent: "#FBBF24", secondary: "#FEF9C3", motif: "bauhaus" },
  { title: "极地科考", english: "POLAR SURVEY", tag: "冒险", palette: ["#1D567A", "#102E44", "#081622"], accent: "#38BDF8", secondary: "#E0F2FE", motif: "mountains" },
  { title: "深海玻璃", english: "ABYSS GLASS", tag: "科幻", palette: ["#184E59", "#0E2A33", "#071318"], accent: "#22D3EE", secondary: "#A5F3FC", motif: "planet" },
  { title: "午夜唱片", english: "VINYL NIGHT", tag: "音乐", palette: ["#5E2046", "#2E1125", "#130910"], accent: "#F472B6", secondary: "#FCE7F3", motif: "eclipse" },
  { title: "荒原邮差", english: "STEPPE COURIER", tag: "公路", palette: ["#6E4021", "#352012", "#140D08"], accent: "#FB923C", secondary: "#FED7AA", motif: "forest" },
];

// 23 部原创虚构游戏：索引 0-3 夯 / 4-8 顶级 / 9-12 人上人 / 13-15 NPC / 16-17 拉完了 / 18-22 待排池
const DEMO_GAMES: readonly Omit<PosterSpec, "year">[] = [
  // 夯 (4)
  { title: "余烬边境", english: "EMBER FRONTIER", tag: "ARPG", platform: "PC / PS5", palette: ["#8A3208", "#3D1807", "#140A06"], accent: "#FB923C", secondary: "#FED7AA", motif: "eclipse" },
  { title: "深空协议", english: "ORBIT PROTOCOL", tag: "策略", platform: "PC", palette: ["#0E4D7A", "#0C2944", "#071220"], accent: "#38BDF8", secondary: "#BAE6FD", motif: "planet" },
  { title: "青苔遗迹", english: "MOSS RELIC", tag: "独立", platform: "PC / Switch", palette: ["#145C42", "#0D2F24", "#071510"], accent: "#4ADE80", secondary: "#DCFCE7", motif: "forest" },
  { title: "星轨漫游", english: "STARDRIFT", tag: "太空", platform: "PC / PS5", palette: ["#2E2F7A", "#171A45", "#0A0C1F"], accent: "#818CF8", secondary: "#FEF08A", motif: "horizon" },
  // 顶级 (5)
  { title: "霓虹信使", english: "NEON COURIER", tag: "动作", platform: "PC / PS5", palette: ["#681E78", "#2E103B", "#120818"], accent: "#E879F9", secondary: "#FAE8FF", motif: "perspective" },
  { title: "镜面城堡", english: "MIRROR CITADEL", tag: "银河城", platform: "PC / Switch", palette: ["#165C69", "#0E303B", "#08161C"], accent: "#22D3EE", secondary: "#CFFAFE", motif: "architecture" },
  { title: "苍穹航线", english: "SKYWARD LINE", tag: "开放世界", platform: "Switch", palette: ["#21417D", "#122347", "#091124"], accent: "#60A5FA", secondary: "#FDE68A", motif: "mountains" },
  { title: "风车物语", english: "WINDMILL TALE", tag: "模拟", platform: "PC / Switch", palette: ["#754C16", "#3A250C", "#160F06"], accent: "#FBBF24", secondary: "#FEF3C7", motif: "bauhaus" },
  { title: "潮汐灯塔", english: "TIDE BEACON", tag: "叙事", platform: "PC", palette: ["#2C4663", "#182638", "#0A1018"], accent: "#7DD3FC", secondary: "#F8FAFC", motif: "waves" },
  // 人上人 (4)
  { title: "铁轨纪元", english: "IRON RAILWAY", tag: "模拟", platform: "PC", palette: ["#6B3E1C", "#331F10", "#140D08"], accent: "#F59E0B", secondary: "#FDE68A", motif: "perspective" },
  { title: "雾岛猎人", english: "MIST HUNTER", tag: "动作", platform: "PC / PS5", palette: ["#2B524C", "#162B29", "#0B1514"], accent: "#2DD4BF", secondary: "#CCFBF1", motif: "silhouette" },
  { title: "纸艺迷宫", english: "ORIGAMI MAZE", tag: "解谜", platform: "PC / Switch", palette: ["#7A2E3E", "#3B1720", "#170A0D"], accent: "#FB7185", secondary: "#FFE4E6", motif: "bauhaus" },
  { title: "雪峰攀登", english: "RIDGE CLIMB", tag: "平台", platform: "PC / Switch", palette: ["#2C5570", "#182D3E", "#0B151F"], accent: "#93C5FD", secondary: "#F8FAFC", motif: "mountains" },
  // NPC (3)
  { title: "废土车间", english: "SCRAP YARD", tag: "生存", platform: "PC", palette: ["#4A4338", "#27231E", "#12100E"], accent: "#D6B28E", secondary: "#FEF3C7", motif: "architecture" },
  { title: "回环地牢", english: "LOOP DUNGEON", tag: "肉鸽", platform: "PC", palette: ["#442C5E", "#241833", "#100B17"], accent: "#A78BFA", secondary: "#EDE9FE", motif: "eclipse" },
  { title: "海岸餐厅", english: "COAST BISTRO", tag: "休闲", platform: "Switch", palette: ["#1B5463", "#0F2C36", "#08161C"], accent: "#38BDF8", secondary: "#FED7AA", motif: "waves" },
  // 拉完了 (2)
  { title: "断线要塞", english: "BROKEN KEEP", tag: "网游", platform: "PC", palette: ["#3A3E4A", "#20232B", "#101217"], accent: "#94A3B8", secondary: "#CBD5E1", motif: "horizon" },
  { title: "空转星港", english: "IDLE PORT", tag: "射击", platform: "PC / PS5", palette: ["#3F2E36", "#23191F", "#120C10"], accent: "#F472B6", secondary: "#E2E8F0", motif: "planet" },
  // 待排池 (5)
  { title: "林间哨所", english: "TIMBER POST", tag: "生存", platform: "PC", palette: ["#264F33", "#142A1B", "#0A140D"], accent: "#4ADE80", secondary: "#BBF7D0", motif: "forest" },
  { title: "琥珀之钟", english: "AMBER CHIME", tag: "解谜", platform: "Switch", palette: ["#7A4A12", "#3C240B", "#170E06"], accent: "#F59E0B", secondary: "#FEF3C7", motif: "silhouette" },
  { title: "极光滑行", english: "AURORA GLIDE", tag: "平台", platform: "PC / Switch", palette: ["#145A63", "#0C2E35", "#07161B"], accent: "#2DD4BF", secondary: "#99F6E4", motif: "waves" },
  { title: "红沙赛车", english: "RED CANYON", tag: "竞速", platform: "PC / PS5", palette: ["#822B1E", "#3E1610", "#170A08"], accent: "#F97316", secondary: "#FFEDD5", motif: "horizon" },
  { title: "时钟工坊", english: "GEAR ATELIER", tag: "策略", platform: "PC", palette: ["#4A3B6E", "#261E3A", "#110D1B"], accent: "#C084FC", secondary: "#F3E8FF", motif: "bauhaus" },
];

const DEMO_CUSTOM: readonly Omit<PosterSpec, "year">[] = [
  { title: "年度专辑", english: "ALBUM OF YEAR", tag: "音乐", palette: ["#561A82", "#26103C", "#0D0716"], accent: "#C084FC", secondary: "#F3E8FF", motif: "planet" },
  { title: "最爱长篇", english: "BEST NOVEL", tag: "阅读", palette: ["#155D75", "#0E2D3B", "#08141C"], accent: "#22D3EE", secondary: "#CFFAFE", motif: "bauhaus" },
  { title: "必刷番剧", english: "ANIME PICK", tag: "动画", palette: ["#6E1D3F", "#331020", "#14080E"], accent: "#FB7185", secondary: "#FFE4E6", motif: "silhouette" },
  { title: "宝藏播客", english: "PODCAST GEM", tag: "音频", palette: ["#1B543D", "#0E2B22", "#081410"], accent: "#34D399", secondary: "#D1FAE5", motif: "waves" },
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

function populateDemoBoard(
  board: RankBoard,
  specs: readonly Omit<PosterSpec, "year">[],
  year: number,
  orientation: "portrait" | "landscape" | "square",
): RankBoard {
  const items = specs.map((spec) => makeItem({ ...spec, year }, orientation));
  for (const item of items) {
    board.items[item.id] = item;
  }
  let cursor = 0;
  for (let i = 0; i < DEMO_DISTRIBUTION.tierCounts.length; i += 1) {
    const count = DEMO_DISTRIBUTION.tierCounts[i];
    board.tiers[i].itemIds = items.slice(cursor, cursor + count).map((item) => item.id);
    cursor += count;
  }
  board.unrankedIds = items
    .slice(cursor, cursor + DEMO_DISTRIBUTION.unrankedCount)
    .map((item) => item.id);
  board.isDemo = true;
  return board;
}

/** 创建带纯本地原创几何海报示例的初始双模式榜单（电影 + 游戏，每套 23 项：已排 18 / 待排 5） */
export function createInitialDemoBoards(year: number = getCurrentYear()): RankBoard[] {
  const movieBoard = populateDemoBoard(createBoard("movie", year), DEMO_MOVIES, year, "portrait");
  const gameBoard = populateDemoBoard(createBoard("game", year), DEMO_GAMES, year, "portrait");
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
    ["#1E3A5F", "#111F33", "#090E18"],
    ["#6B2E12", "#2F160C", "#120A08"],
    ["#145743", "#0E2926", "#081314"],
    ["#4B246B", "#211233", "#0E0817"],
    ["#6E1B2E", "#2E101E", "#12080D"],
  ];
  const accents = ["#60A5FA", "#F59E0B", "#34D399", "#C084FC", "#FB7185"];
  const secondaries = ["#DBEAFE", "#FEF3C7", "#D1FAE5", "#F3E8FF", "#FFE4E6"];
  const motifs: PosterMotif[] = [
    "planet",
    "mountains",
    "architecture",
    "eclipse",
    "waves",
    "perspective",
    "forest",
    "silhouette",
    "bauhaus",
    "horizon",
  ];
  const hash = Array.from(title).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const orientation = mode === "custom" ? "square" : "portrait";

  return generateStylizedCover(
    {
      title: title.trim() || "未命名作品",
      english:
        subtitle.trim() ||
        (mode === "game" ? "GAME CARD" : mode === "movie" ? "MOVIE CARD" : "CUSTOM CARD"),
      tag: mode === "game" ? "游戏" : mode === "movie" ? "电影" : "自定义",
      year,
      palette: palettes[hash % palettes.length],
      accent: accents[hash % accents.length],
      secondary: secondaries[hash % secondaries.length],
      motif: motifs[hash % motifs.length],
    },
    orientation,
  );
}

/** 为指定模式创建一批示例卡片，供“载入示例”按钮使用 */
export function createDemoCardsForMode(
  mode: BoardMode,
  year: number = getCurrentYear(),
): RankItem[] {
  if (mode === "game") {
    return DEMO_GAMES.slice(0, 6).map((spec) => makeItem({ ...spec, year }, "portrait"));
  }
  if (mode === "custom") {
    return DEMO_CUSTOM.map((spec) => makeItem({ ...spec, year }, "square"));
  }
  return DEMO_MOVIES.slice(0, 6).map((spec) => makeItem({ ...spec, year }, "portrait"));
}
