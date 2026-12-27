import { expect, test } from "@playwright/test";
import { GET as searchMovie } from "../src/app/api/search/movie/route";
import { GET as searchGame } from "../src/app/api/search/game/route";
import { IncomingMessage } from "node:http";
import { Socket } from "node:net";
import { imageResponse, isPublicAddress } from "../src/lib/server/image-proxy";
import { allowedImageUrl, proxyUrl } from "../src/lib/cover-url";
import type { SearchResponse } from "../src/types/search";

test("代理只接受白名单 HTTPS 地址，拒绝自定义端口、凭据和本地地址", async ({ request }) => {
  for (const url of [
    "http://image.tmdb.org/a", "https://image.tmdb.org.example.com/a", "https://lain.bgm.tv.example.com/a.jpg",
    "https://user@image.tmdb.org/a", "https://image.tmdb.org:444/a",
    "https://127.0.0.1/a", "https://[::1]/a", "file:///a",
  ]) {
    expect((await request.get(proxyUrl(url))).status()).toBe(400);
  }
  expect(allowedImageUrl("https://lain.bgm.tv/pic/cover/l/a.jpg")?.hostname).toBe("lain.bgm.tv");
  for (const ip of [
    "127.0.0.1", "10.1.1.1", "172.16.0.1", "192.168.1.1", "169.254.1.1",
    "0.0.0.0", "100.64.0.1", "::1", "::ffff:127.0.0.1", "fc00::1", "fe80::1",
  ]) expect(isPublicAddress(ip), ip).toBe(false);
  expect(isPublicAddress("1.1.1.1")).toBe(true);
  expect(isPublicAddress("2606:4700:4700::1111")).toBe(true);
});

test("拒绝重定向、非图片和超限响应，分块流也受限", async () => {
  function image(type = "image/jpeg", status = 200, size?: string) {
    const upstream = new IncomingMessage(new Socket());
    upstream.statusCode = status;
    upstream.headers = { "content-type": type, "content-length": size };
    return upstream;
  }
  expect((await imageResponse(image("image/jpeg", 302))).status).toBe(502);
  expect((await imageResponse(image("text/html"))).status).toBe(415);
  expect((await imageResponse(image("image/svg+xml"))).status).toBe(415);
  expect((await imageResponse(image("image/png", 200, "4194305"))).status).toBe(413);
  const stream = image();
  stream.push(Buffer.alloc(4194304));
  stream.push(Buffer.alloc(1));
  stream.push(null);
  expect((await imageResponse(stream)).status).toBe(413);
});

test("空搜索和未配置 TMDB 返回结构化中文提示", async ({ request }) => {
  expect((await request.get("/api/search/game?q=%20")).status()).toBe(400);
  const res = await request.get("/api/search/movie?q=电影");
  expect(res.status()).toBe(503);
  expect(await res.json()).toMatchObject({
    code: "TMDB_NOT_CONFIGURED", results: [], message: expect.stringContaining("本地上传"),
  });
});

test("TMDB 中文参数、封面和年份映射，错误响应不含密钥", async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.TMDB_API_KEY;
  const key = crypto.randomUUID();
  const req = new Request("http://localhost/api/search/movie?q=测试影片");
  try {
    process.env.TMDB_API_KEY = key;
    let upstream: URL | undefined;
    globalThis.fetch = async (input) => {
      upstream = new URL(String(input));
      return Response.json({ results: [
        { id: 123, title: "测试影片", original_title: "Test", release_date: "2023-05-01",
          poster_path: "/cover.jpg", backdrop_path: "/back.jpg" },
        { id: 124, title: "无图", poster_path: null },
      ] });
    };
    const response = await searchMovie(req);
    expect(upstream?.hostname).toBe("api.themoviedb.org");
    expect(upstream?.searchParams.get("language")).toBe("zh-CN");
    expect(upstream?.searchParams.get("query")).toBe("测试影片");
    expect(upstream?.searchParams.get("api_key")).toBe(key);
    expect(await response.json()).toEqual({ results: [{
      title: "测试影片", source: "tmdb", subtitle: "Test", year: 2023, externalId: "123",
      portrait: ["https://image.tmdb.org/t/p/w780/cover.jpg"],
      landscape: ["https://image.tmdb.org/t/p/w1280/back.jpg"],
    }] });
    globalThis.fetch = async () => { throw new Error(key); };
    const error = await searchMovie(req);
    expect(error.status).toBe(502);
    expect(await error.text()).not.toContain(key);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.TMDB_API_KEY;
    else process.env.TMDB_API_KEY = originalKey;
  }
});

test("Bangumi 与 Steam 融合支持中文游戏桥接与主机独占返回", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (input) => {
      const url = new URL(String(input));
      if (url.hostname === "api.bgm.tv") {
        return Response.json({
          data: [
            {
              id: 283730,
              name: "Outer Wilds",
              name_cn: "星际拓荒",
              date: "2019-05-28",
              images: { large: "https://lain.bgm.tv/pic/cover/l/outer.jpg" },
            },
            {
              id: 999001,
              name: "Zelda Console Exclusive",
              name_cn: "塞尔达传说：示例",
              date: "2023-05-12",
              images: { large: "https://lain.bgm.tv/pic/cover/l/zelda.jpg" },
            },
          ],
        });
      }
      if (url.hostname === "store.steampowered.com") {
        const term = url.searchParams.get("term");
        if (term === "Outer Wilds") {
          return Response.json({
            items: [{ id: 753640, type: "app", name: "Outer Wilds" }],
          });
        }
        return Response.json({ items: [] });
      }
      throw new Error(`Unexpected fetch: ${url.href}`);
    };

    const res = await searchGame(new Request("http://localhost/api/search/game?q=星际拓荒"));
    expect(res.status).toBe(200);
    const data: SearchResponse = await res.json();
    expect(data.results).toEqual([
      {
        source: "steam",
        externalId: "753640",
        title: "星际拓荒",
        subtitle: "Outer Wilds",
        year: 2019,
        portrait: [
          "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/753640/library_600x900_2x.jpg",
          "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/753640/library_600x900.jpg",
          "https://lain.bgm.tv/pic/cover/l/outer.jpg",
        ],
        landscape: [
          "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/753640/header_2x.jpg",
          "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/753640/header.jpg",
          "https://lain.bgm.tv/pic/cover/l/outer.jpg",
        ],
      },
      {
        source: "bangumi",
        externalId: "bgm-999001",
        title: "塞尔达传说：示例",
        subtitle: "Zelda Console Exclusive",
        year: 2023,
        portrait: ["https://lain.bgm.tv/pic/cover/l/zelda.jpg"],
        landscape: ["https://lain.bgm.tv/pic/cover/l/zelda.jpg"],
      },
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("双引擎区分无匹配、来源部分不可用及全部不可用", async () => {
  const original = globalThis.fetch;
  const req = new Request("http://localhost/api/search/game?q=sample");
  try {
    for (const [steam, bangumi, count] of [
      [true, true, 0], [true, false, 0], [true, false, 1], [false, true, 1], [false, false, 0],
    ] as const) {
      globalThis.fetch = async (input) => {
        const isSteam = new URL(String(input)).hostname === "store.steampowered.com";
        if (isSteam ? !steam : !bangumi) throw new Error("timeout");
        return Response.json(isSteam
          ? { items: count ? [{ type: "app", id: 1, name: "sample" }] : [] }
          : { data: count ? [{ id: 2, name: "sample", images: { large: "https://lain.bgm.tv/2.jpg" } }] : [] });
      };
      const response = await searchGame(req);
      const json: SearchResponse = await response.json();
      expect(json.results).toHaveLength(count);
      expect(response.status).toBe(steam || bangumi ? 200 : 502);
      if (steam !== bangumi) {
        expect(json.code).toBe("PARTIAL_RESULTS");
        expect(json.message).toContain(steam ? "Bangumi" : "Steam");
      } else {
        expect(json.code).toBe(steam ? undefined : "UPSTREAM_ERROR");
      }
    }
  } finally {
    globalThis.fetch = original;
  }
});

if (process.env.TEST_LIVE_STEAM === "1") {
  test("Steam 实网中文搜索与横竖封面代理", async ({ request }) => {
    test.setTimeout(45000);
    const res = await request.get("/api/search/game?q=黑神话");
    const data: SearchResponse = await res.json();
    expect(res.status(), data.message).toBe(200);
    const game = data.results.find((item) => item.externalId === "2358720")!;
    expect(game.title).toContain("黑神话");
    for (const url of [game.landscape[0], game.portrait[0]]) {
      const response = await request.get(proxyUrl(url));
      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toBe("image/jpeg");
      expect((await response.body()).length).toBeGreaterThan(10000);
    }
  });
}
