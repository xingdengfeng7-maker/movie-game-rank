import { expect, test, type Page, type Locator } from "@playwright/test";
import { readFile } from "node:fs/promises";

const errors = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  const messages: string[] = [];
  errors.set(page, messages);
  page.on("pageerror", (error) => messages.push(error.message));
  await page.goto("/");
  await expect(page.getByTestId("ranked-counter")).toHaveText("已排 3 / 6");
});

test.afterEach(({ page }) => {
  expect(errors.get(page)).toEqual([]);
});

async function drag(page: Page, from: Locator, to: Locator, cancel = false) {
  // 等待 dnd-kit 的回弹与排序动画结束，避免读到移动途中的坐标。
  await from.hover({ trial: true });
  await to.hover({ trial: true });
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 24 });
  if (cancel) await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(page.locator("main img")).toHaveCount(6);
}

test("拖过多档只撤销一次，支持同档排序、重做和取消", async ({ page }) => {
  const pool = page.getByRole("region", { name: "待排作品池" });
  const first = page.locator('[data-tier-label="夯"]');
  const card = pool.locator("[data-item-id]").first();
  await drag(page, card, first, true);
  await expect(page.getByRole("button", { name: "撤销" })).toBeDisabled();
  await expect(card.locator("img")).toHaveAttribute("alt", "星环回响");
  await drag(page, card, first);
  await expect(first.locator("img")).toHaveCount(2);
  await expect(first.getByAltText("星环回响")).toBeVisible();
  await page.keyboard.press("Control+z");
  await expect(first.locator("img")).toHaveCount(1);
  await expect(card.locator("img")).toHaveAttribute("alt", "星环回响");
  await page.keyboard.press("Control+y");
  const cards = first.locator("[data-item-id]");
  await expect(cards).toHaveCount(2);
  await drag(page, cards.last(), cards.first());
  await expect(cards.first().locator("img")).toHaveAttribute("alt", "星环回响");
  await page.keyboard.press("Control+z");
  await expect(cards.first().locator("img")).toHaveAttribute("alt", "沙丘纪事");
  await page.getByText("新增档位", { exact: true }).click();
  await expect(page.getByRole("button", { name: "重做" })).toBeDisabled();
});

test("切换电影和游戏榜，新建自定义榜，历史相互隔离", async ({ page }) => {
  await page.getByText("新增档位", { exact: true }).click();
  const manager = page.getByRole("dialog", { name: "管理年度榜单" });
  await page.getByRole("button", { name: /2026 · 电影/ }).click();
  await manager.getByText(/年度游戏 · 从夯到拉/).click();
  await expect(page.locator("h1")).toContainText("年度游戏");
  await expect(page.getByRole("button", { name: "撤销" })).toBeDisabled();
  await page.getByRole("button", { name: /2026 · 游戏/ }).click();
  await manager.getByRole("combobox").selectOption("2027");
  await manager.getByRole("button", { name: "自定义", exact: true }).click();
  await manager.getByText("创建并切换").click();
  await expect(page.locator("h1")).toContainText("2027 个人万物");
  await expect(page.getByTestId("ranked-counter")).toHaveText("已排 0 / 0");
  await page.getByRole("button", { name: /2027 · 自定义/ }).click();
  await manager.getByText(/年度电影 · 从夯到拉/).click();
  await page.keyboard.press("Control+z");
  await expect(page.locator("[data-tier-id]")).toHaveCount(5);
});

test("无密钥提示与本地传图入口", async ({ page }) => {
  await page.getByText("在线搜索").click();
  const dialog = page.getByRole("dialog", { name: "在线搜索" });
  await dialog.getByRole("searchbox").fill("测试");
  await dialog.getByRole("button", { name: "搜索", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("未配置 TMDB");
  const chooser = page.waitForEvent("filechooser");
  await dialog.getByText("本地传图").click();
  await (await chooser).setFiles({
    name: "本地海报.svg", mimeType: "image/svg+xml",
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"/>'),
  });
  await expect(page.getByAltText("本地海报")).toBeVisible();
});

test("中文搜索通过代理加入、裁剪、归档，2x PNG 包含实际封面", async ({ page }) => {
  const img = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 900;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#00ffff";
    ctx.fillRect(0, 0, 600, 900);
    return canvas.toDataURL().split(",")[1];
  });
  const portrait = "https://shared.fastly.steamstatic.com/test.jpg";
  await page.route("**/api/search/game?*", (route) => {
    expect(new URL(route.request().url()).searchParams.get("q")).toBe("测试游戏");
    return route.fulfill({ json: { results: [{
      source: "steam", externalId: "123", title: "测试游戏", landscape: [], portrait: [portrait],
    }] } });
  });
  await page.route("**/api/image-proxy?*", (route) => {
    expect(new URL(route.request().url()).searchParams.get("url")).toBe(portrait);
    return route.fulfill({ contentType: "image/png", body: Buffer.from(img, "base64") });
  });
  await page.getByText("在线搜索").click();
  await page.getByText("游戏 · Steam").click();
  await page.getByRole("searchbox").fill("测试游戏");
  await page.getByRole("searchbox").press("Enter");
  await page.getByRole("button", { name: "添加 测试游戏" }).click();
  await expect(page.getByAltText("测试游戏")).toHaveAttribute("src", /^data:image\/webp/);
  await page.getByRole("button", { name: "编辑 测试游戏", exact: true }).click();
  await page.getByText("裁剪封面").click();
  await page.getByRole("slider").press("End");
  await page.getByText("应用裁剪").click();
  const dialog = page.getByRole("dialog", { name: "编辑作品" });
  await expect.poll(() => dialog.locator("img").evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBe(200);
  await dialog.getByText("NPC", { exact: true }).click();
  await dialog.getByText("保存修改").click();
  const cover = page.locator('[data-tier-label="NPC"] img');
  await expect(cover).toBeVisible();
  const rect = (await cover.boundingBox())!;
  const board = (await page.locator("main section").first().locator("..").boundingBox())!;
  const download = page.waitForEvent("download");
  await page.getByText("导出高清图").click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.png$/);
  const bytes = await readFile(await file.path());
  expect(bytes.readUInt32BE(16)).toEqual(board.width * 2);
  const pixel = await page.evaluate(async ({ data, x, y }) => {
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.drawImage(image, x, y, 1, 1, 0, 0, 1, 1);
    return [...ctx.getImageData(0, 0, 1, 1).data];
  }, { data: bytes.toString("base64"), x: Math.round((rect.x - board.x) * 2 + rect.width), y: Math.round((rect.y - board.y) * 2 + rect.height) });
  expect(pixel[0]).toBeLessThan(10);
  expect(pixel[1]).toBeGreaterThan(245);
  expect(pixel[2]).toBeGreaterThan(245);
});

test("完整备份与模板包可回读，旧版缺省字体兼容，非法外链拒绝导入", async ({ page }) => {
  const input = page.locator('input[accept*="json"]');
  for (const template of [false, true]) {
    const download = page.waitForEvent("download");
    await page.getByText("备份 / 模板").click();
    await page.getByText(template ? "导出待排模板包 JSON" : "导出完整备份 JSON").click();
    const pkg = JSON.parse(await readFile(await (await download).path(), "utf8"));
    delete pkg.board.tierStyle;
    pkg.board.title = template ? "测试模板" : "旧版备份";
    const upload = () => input.setInputFiles({
      name: "board.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(pkg)),
    });
    await upload();
    await expect(page.locator("h1")).toHaveText(pkg.board.title);
    await expect(page.getByTestId("ranked-counter")).toHaveText(template ? "已排 0 / 6" : "已排 3 / 6");
    pkg.board.items[Object.keys(pkg.board.items)[0]].coverUrl = "https://example.org/test.png";
    await upload();
    await expect(page.getByText(/无效的 v1 榜单文件/)).toBeVisible();
  }
});

test("一键清空榜单可将全部作品退回待排池并支持撤销", async ({ page }) => {
  const clearBtn = page.getByRole("button", { name: "清空榜单", exact: true });
  const pool = page.getByRole("region", { name: "待排作品池" });

  await expect(clearBtn).toBeEnabled();
  await clearBtn.click();

  await expect(page.getByTestId("ranked-counter")).toHaveText("已排 0 / 6");
  await expect(pool.locator("[data-item-id]")).toHaveCount(6);
  await expect(clearBtn).toBeDisabled();

  await page.keyboard.press("Control+z");
  await expect(page.getByTestId("ranked-counter")).toHaveText("已排 3 / 6");
  await expect(pool.locator("[data-item-id]")).toHaveCount(3);
  await expect(clearBtn).toBeEnabled();
});
