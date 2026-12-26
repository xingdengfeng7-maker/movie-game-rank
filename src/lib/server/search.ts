import type { SearchResponse, SearchResult } from "@/types/search";

export function searchError(code: SearchResponse["code"], message: string, status: number) {
  return Response.json({ code, message, results: [] } satisfies SearchResponse, { status });
}

export async function search(
  request: Request,
  endpoint: string,
  params: Record<string, string>,
  queryKey: "term" | "query",
  parse: (body: unknown) => SearchResult[],
) {
  const query = new URL(request.url).searchParams.get("q")?.trim();
  if (!query || query.length > 100) {
    return searchError("INVALID_QUERY", "请输入 1 至 100 个字符的作品名。", 400);
  }
  const url = new URL(endpoint);
  url.search = new URLSearchParams({ ...params, [queryKey]: query }).toString();
  try {
    const response = await fetch(url, {
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error();
    const results = parse(await response.json()).slice(0, 20);
    return Response.json({ results } satisfies SearchResponse);
  } catch {
    return searchError("UPSTREAM_ERROR", "搜索服务暂不可用，请稍后重试或使用本地传图。", 502);
  }
}
