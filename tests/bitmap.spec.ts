import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function importBitmaps(page: Page, count: number) {
  await page.goto("/");
  await expect(page.getByTestId("ranked-counter")).toHaveText("已排 18 / 23");
  const createdAt = new Date().toISOString();
  const covers = await page.evaluate(n => {
    const canvas = document.createElement("canvas");
    canvas.width = 120;
    canvas.height = 180;
    const ctx = canvas.getContext("2d")!;
    return Array.from({ length: n }, (_, i) => {
      // 固定无损 WebP，即使浏览器只支持编码 PNG 也能覆盖 WebP 解码。
      if (!i) return "data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvF8AIAAdQkn7Xrv+BiOh/AAA=";
      ctx.fillStyle = `hsl(${i * 43}, 68%, 58%)`;
      ctx.fillRect(0, 0, 120, 180);
      return canvas.toDataURL(i % 2 ? "image/jpeg" : "image/png");
    });
  }, count);
  const items = covers.map((coverUrl, i) => ({
    id: "b" + i, title: "位图" + i, createdAt, source: "local", coverUrl,
  }));
  const board = {
    id: "bitmaps", schemaVersion: 1, title: "位图测试", subtitle: "", year: 2026,
    mode: "movie", aspectRatio: "2:3", showTitles: true, unrankedIds: [],
    createdAt, updatedAt: createdAt,
    items: Object.fromEntries(items.map(item => [item.id, item])),
    tiers: [{ id: "t", label: "夯", color: "#EF4444", itemIds: items.map(item => item.id) }],
  };
  await page.locator('input[accept*="json"]').setInputFiles({
    name: "covers.json", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 1, type: "full-board", exportedAt: createdAt, board })),
  });
  await expect(page.locator("main h1")).toHaveText(board.title);
}

async function checkDownload(page: Page, preview: boolean, count: number) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: preview ? "下载 PNG" : /导出高清图/ }).click();
  const file = await readFile(await (await pending).path());
  const pixels = await page.evaluate(async ({ png, preview }) => {
    const img = new Image();
    img.src = "data:image/png;base64," + png;
    await img.decode();
    const root = preview ? document.querySelector("[data-export-board]")! : document.querySelector("main section")!.parentElement!;
    const r = root.getBoundingClientRect();
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    return Array.from(root.querySelectorAll("img"), cover => {
      const b = cover.getBoundingClientRect();
      const x = Math.floor((b.left + b.width / 2 - r.left) * img.width / r.width);
      const y = Math.floor((b.top + b.height / 3 - r.top) * img.height / r.height);
      ctx.drawImage(img, x, y, 1, 1, 0, 0, 1, 1);
      ctx.drawImage(cover, 0, 0, 1, 1, 1, 0, 1, 1);
      const data = ctx.getImageData(0, 0, 2, 1).data;
      return [0, 1, 2].every(i => Math.abs(data[i] - data[i + 4]) <= 4);
    });
  }, { png: file.toString("base64"), preview });
  expect(pixels).toEqual(Array(count).fill(true));
  await expect(page.locator("[data-export-offscreen]")).toHaveCount(0);
  return file;
}

test("首次快捷导出逐张保留 WebP、JPEG、PNG", async ({ page }) => {
  await importBitmaps(page, 10);
  await checkDownload(page, false, 10);
});

for (const count of [47, 100]) {
  test(`${count} 张位图首次、再次和更改倍率后逐卡检查与缓存失效`, async ({ page, browserName }) => {
    // WebKit CI 需要在同一用例内完成三次下载、解码与逐卡比对。
    if (browserName === "webkit") test.setTimeout(60_000);
    await importBitmaps(page, count);
    await page.getByRole("button", { name: "导出预览与设置" }).click();
    await page.getByText("导出预览与排版设置…").click();
    await page.evaluate(() => {
      const encode = HTMLCanvasElement.prototype.toBlob;
      let calls = 0;
      HTMLCanvasElement.prototype.toBlob = function (...args) {
        document.body.dataset.encodes = String(++calls);
        return encode.apply(this, args);
      };
    });
    const first = await checkDownload(page, true, count);
    await checkDownload(page, true, count);
    const calls = count < 48 ? 2 : 1;
    await expect(page.locator("body")).toHaveAttribute("data-encodes", String(calls));
    await page.getByRole("button", { name: /1x/ }).click();
    const smaller = await checkDownload(page, true, count);
    expect(smaller.readUInt32BE(16)).toEqual(first.readUInt32BE(16) / 2);
    await expect(page.locator("body")).toHaveAttribute("data-encodes", String(calls + 1));
  });
}

test("大榜单漏画一张即中止，重试和缓存命中均逐卡核对", async ({ page, browserName }) => {
  // 两次故障注入都要等到绘制阶段，随后还要校验三次下载。
  if (browserName === "webkit") test.setTimeout(90_000);
  const expectExport = browserName === "webkit" ? expect.configure({ timeout: 15_000 }) : expect;
  await importBitmaps(page, 48);
  await page.getByRole("button", { name: "导出预览与设置" }).click();
  await page.getByText("导出预览与排版设置…").click();
  const downloads: string[] = [];
  page.on("download", d => downloads.push(d.suggestedFilename()));
  await page.evaluate(() => {
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    let index = 0;
    CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, image, ...args) {
      if (this.canvas.width > 1000 && args.length === 8 && index++ === 31) {
        CanvasRenderingContext2D.prototype.drawImage = draw;
        return;
      }
      Reflect.apply(draw, this, [image, ...args]);
    } as typeof draw;
  });
  await page.getByRole("button", { name: "下载 PNG" }).click();
  await expectExport(page.getByRole("dialog")).toContainText("封面绘制失败（位图31）");
  await expect(page.locator("[data-export-offscreen]")).toHaveCount(0);
  expect(downloads).toEqual([]);
  // 编码返回非空但不完整的 image/png，也不能提示成功或污染下一次下载。
  await page.evaluate(() => {
    const encode = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (cb) {
      HTMLCanvasElement.prototype.toBlob = encode;
      cb(new Blob([new Uint8Array(64)], { type: "image/png" }));
    };
  });
  await page.getByRole("button", { name: "下载 PNG" }).click();
  await expectExport(page.getByRole("dialog")).toContainText("PNG 编码失败");
  expect(downloads).toEqual([]);
  const first = await checkDownload(page, true, 48);
  expect((await checkDownload(page, true, 48)).equals(first)).toBe(true);
  await page.getByRole("button", { name: /紧凑分享/ }).click();
  await page.getByRole("button", { name: /3x/ }).click();
  await checkDownload(page, true, 48);
});
