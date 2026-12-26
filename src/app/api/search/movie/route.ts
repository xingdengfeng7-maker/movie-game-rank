import { z } from "zod";
import { search, searchError } from "@/lib/server/search";

const movies = z.object({
  results: z.array(z.object({
    id: z.number().int().positive(),
    title: z.string(),
    original_title: z.string().optional(),
    release_date: z.string().nullish(),
    poster_path: z.string().nullish(),
    backdrop_path: z.string().nullish(),
  })),
});

function covers(path: string | null | undefined, size: string) {
  return path && /^\/[\w.-]+$/.test(path) ? [`https://image.tmdb.org/t/p/${size}${path}`] : [];
}

export function GET(request: Request) {
  const key = process.env.TMDB_API_KEY?.trim();
  if (!key) {
    return searchError("TMDB_NOT_CONFIGURED", "本站未配置 TMDB 密钥。请从本地上传电影海报，或按 Ctrl+V 粘贴图片。", 503);
  }
  return search(request, "https://api.themoviedb.org/3/search/movie",
    { api_key: key, language: "zh-CN", include_adult: "false" }, "query", (body) =>
      movies.parse(body).results.map((movie) => ({
        source: "tmdb" as const,
        externalId: String(movie.id),
        title: movie.title,
        subtitle: movie.original_title !== movie.title ? movie.original_title : undefined,
        year: Number(movie.release_date?.slice(0, 4)) || undefined,
        portrait: covers(movie.poster_path, "w780"),
        landscape: covers(movie.backdrop_path, "w1280"),
      })).filter((movie) => movie.portrait.length || movie.landscape.length),
  );
}
