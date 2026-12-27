import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function readPngDims(filePath: string) {
  const bytes = await readFile(filePath);
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
    size: bytes.length,
  };
}

test("初始 23 项示例分布准确、不覆盖已有存档，新建个人榜单为空", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("ranked-counter")).toHaveText("已排 18 / 23");
  await expect(page.getByTestId("pool-counter")).toHaveText("5");

  const expectedCounts = [
    ["夯", 4],
    ["顶级", 5],
    ["人上人", 4],
    ["NPC", 3],
    ["拉完了", 2],
  ] as const;
  for (const [label, count] of expectedCounts) {
    await expect(page.locator(`[data-tier-label="${label}"] [data-item-id]`)).toHaveCount(count);
  }

  // 点击“开始我的榜单”应创建真正空白的个人榜单
  await page.getByRole("button", { name: "开始我的榜单" }).click();
  await expect(page.getByTestId("ranked-counter")).toHaveText("已排 0 / 0");
  await expect(page.getByTestId("pool-counter")).toHaveText("0");
  await expect(page.locator("header [role=status]").filter({ hasText: "已保存" })).toBeVisible();

  // 刷新后仍保留用户创建的空白榜单，不会被示例覆盖
  await page.reload();
  await expect(page.getByTestId("ranked-counter")).toHaveText("已排 0 / 0");
});

test("导出预览三种排版、倍率、内容开关不改原榜单，隐藏空档位降低高度", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("ranked-counter")).toHaveText("已排 18 / 23");

  // 构造一个只有 3 部作品、3 个空档位的榜单
  const now = new Date().toISOString();
  const svg = `data:image/svg+xml;base64,${Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="180"><rect width="120" height="180" fill="#2563eb"/></svg>',
  ).toString("base64")}`;
  const smallBoard = {
    schemaVersion: 1,
    type: "full-board",
    exportedAt: now,
    board: {
      id: "small_3",
      schemaVersion: 1,
      title: "精选三部",
      subtitle: "原始副标题",
      year: new Date().getFullYear(),
      mode: "movie",
      aspectRatio: "2:3",
      showTitles: true,
      tiers: [
        { id: "t1", label: "夯", color: "#EF4444", itemIds: ["a", "b"] },
        { id: "t2", label: "顶级", color: "#F97316", itemIds: ["c"] },
        { id: "t3", label: "人上人", color: "#EAB308", itemIds: [] },
        { id: "t4", label: "NPC", color: "#22C55E", itemIds: [] },
        { id: "t5", label: "拉完了", color: "#64748B", itemIds: [] },
      ],
      unrankedIds: [],
      items: {
        a: { id: "a", title: "作品A", coverUrl: svg, source: "demo", createdAt: now },
        b: { id: "b", title: "作品B", coverUrl: svg, source: "demo", createdAt: now },
        c: { id: "c", title: "作品C", coverUrl: svg, source: "demo", createdAt: now },
      },
      createdAt: now,
      updatedAt: now,
    },
  };
  await page.locator('input[accept*="json"]').setInputFiles({
    name: "small-3.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(smallBoard)),
  });
  await expect(page.locator("h1")).toHaveText("精选三部");

  // 打开导出预览弹窗
  await page.getByRole("button", { name: "导出预览与设置" }).click();
  await page.getByText("导出预览与排版设置…").click();
  const dialog = page.getByRole("dialog", { name: "导出预览" });
  await expect(dialog).toBeVisible();

  // 标准宽版 2x -> 2400px 宽
  const stdDl = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "下载 PNG" }).click();
  const stdDims = await readPngDims(await (await stdDl).path());
  expect(stdDims.width).toBe(2400);

  // 自动适配 2x -> 比标准宽版更紧凑（720~900px 逻辑宽 => 1440~1800px 物理宽）
  await dialog.getByRole("button", { name: /自动适配/ }).click();
  const autoDl = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "下载 PNG" }).click();
  const autoDims = await readPngDims(await (await autoDl).path());
  expect(autoDims.width).toBeLessThan(stdDims.width);
  expect(autoDims.width).toBeGreaterThanOrEqual(1440);

  // 紧凑分享 1x 与 3x 输出尺寸成 3 倍关系
  await dialog.getByRole("button", { name: /紧凑分享/ }).click();
  await dialog.getByRole("button", { name: /1x/ }).click();
  const c1Dl = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "下载 PNG" }).click();
  const c1Dims = await readPngDims(await (await c1Dl).path());

  await dialog.getByRole("button", { name: /3x/ }).click();
  const c3Dl = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "下载 PNG" }).click();
  const c3Dims = await readPngDims(await (await c3Dl).path());
  expect(c3Dims.width).toBe(c1Dims.width * 3);
  expect(c3Dims.height).toBe(c1Dims.height * 3);

  // 隐藏空档位后高度显著减少
  await dialog.getByRole("button", { name: /1x/ }).click();
  await dialog.getByLabel("保留空档位").uncheck();
  await dialog.getByLabel("作品名称").uncheck();
  await dialog.getByLabel("副标题").uncheck();
  await dialog.getByLabel("榜单统计与进度").uncheck();
  await dialog.getByLabel("底部署名").uncheck();
  const trimmedDl = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "下载 PNG" }).click();
  const trimmedDims = await readPngDims(await (await trimmedDl).path());
  expect(trimmedDims.height).toBeLessThan(c1Dims.height - 100);

  // 关闭预览不修改原榜单、不产生撤销记录
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.locator("main section p").first()).toHaveText("原始副标题");
  await expect(page.locator('[data-tier-label="NPC"]')).toBeVisible();
});

test("移动端与桌面端在相同导出配置下输出相同的尺寸与档位文字", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("ranked-counter")).toHaveText("已排 18 / 23");

  // 桌面端标准宽版 2x
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "导出预览与设置" }).click();
  await page.getByText("导出预览与排版设置…").click();
  const dialog = page.getByRole("dialog", { name: "导出预览" });
  const deskDl = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "下载 PNG" }).click();
  const deskPath = await (await deskDl).path();
  const deskDims = await readPngDims(deskPath);
  await page.keyboard.press("Escape");

  // 移动端 390×844 一键导出（同样走标准宽版 2x ExportBoard）
  await page.setViewportSize({ width: 390, height: 844 });
  const mobDl = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出" }).click();
  const mobPath = await (await mobDl).path();
  const mobDims = await readPngDims(mobPath);
  expect(mobDims.width).toBe(deskDims.width);
  expect(mobDims.height).toBe(deskDims.height);

  // 解码后比较整列标签，容许浏览器抗锯齿的微小色差，能识别 sm: 字号回退。
  const differentPixels = await countPixelChanges(page, await readFile(deskPath), await readFile(mobPath), {
    x: 30, y: 218, width: 208, height: deskDims.height - 320,
  });
  expect(differentPixels).toBeLessThan(50);
});

async function countPixelChanges(
  page: Page,
  before: Buffer,
  after: Buffer,
  region: { x: number; y: number; width: number; height: number },
) {
  return page.evaluate(async ({ pngs, region }) => {
    const [a, b] = await Promise.all(pngs.map(async (png) => {
      const image = new Image();
      image.src = "data:image/png;base64," + png;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = region.width;
      canvas.height = region.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, -region.x, -region.y);
      return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    }));
    let count = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 45) count++;
    }
    return count;
  }, { pngs: [before, after].map((png) => png.toString("base64")), region });
}

test("空榜单隐藏空档位时禁用下载，损坏封面导出给出中文报错", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "开始我的榜单" }).click();
  await page.getByRole("button", { name: "导出预览与设置" }).click();
  await page.getByText("导出预览与排版设置…").click();
  const dialog = page.getByRole("dialog", { name: "导出预览" });
  await dialog.getByLabel("保留空档位").uncheck();
  await expect(dialog.getByText("当前没有可导出的档位")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "下载 PNG" })).toBeDisabled();
  await page.keyboard.press("Escape");
  const downloads: string[] = [];
  page.on("download", (file) => downloads.push(file.suggestedFilename()));
  await page.getByRole("button", { name: "导出高清图" }).click();
  await expect(page.getByText(/当前没有可导出的档位/)).toBeVisible();
  expect(downloads).toEqual([]);
  await expect(page.locator("[data-export-offscreen]")).toHaveCount(0);

  // 导出一张包含损坏封面的榜单，验证导出中止并报错
  const now = new Date().toISOString();
  const broken = {
    schemaVersion: 1,
    type: "full-board",
    exportedAt: now,
    board: {
      id: "broken_1",
      schemaVersion: 1,
      title: "坏图测试",
      subtitle: "",
      year: new Date().getFullYear(),
      mode: "movie",
      aspectRatio: "2:3",
      showTitles: true,
      tiers: [{ id: "t1", label: "夯", color: "#EF4444", itemIds: ["bad"] }],
      unrankedIds: [],
      items: {
        bad: {
          id: "bad",
          title: "损坏作品",
          coverUrl: "data:image/png;base64,iVBORw0KGgo=",
          source: "local",
          createdAt: now,
        },
      },
      createdAt: now,
      updatedAt: now,
    },
  };
  await page.locator('input[accept*="json"]').setInputFiles({
    name: "broken.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(broken)),
  });
  await page.getByRole("button", { name: /导出高清图/ }).click();
  await expect(page.getByText(/封面解码失败/)).toBeVisible();
});

test("桌面固定待排池缩略图尺寸小于榜单卡片、浅色底不透明且高度紧凑", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await expect(page.getByTestId("ranked-counter")).toHaveText("已排 18 / 23");

  // 检查待排池缩略图与榜单卡片尺寸解耦
  const sizes = await page.evaluate(() => {
    const boardCard = document.querySelector('[data-tier-id] [data-item-id] > div')?.getBoundingClientRect();
    const poolCard = document.querySelector('[data-pool-pinned] [data-item-id] > div')?.getBoundingClientRect();
    const dock = document.querySelector("[data-pool-pinned]");
    const dockRect = dock?.getBoundingClientRect();
    return {
      boardW: boardCard?.width ?? 0,
      poolW: poolCard?.width ?? 0,
      dockH: dockRect?.height ?? 0,
      darkBg: dock ? getComputedStyle(dock).backgroundColor : "",
    };
  });
  expect(sizes.poolW).toBeLessThan(sizes.boardW);
  expect(sizes.dockH).toBeLessThanOrEqual(180);
  expect(sizes.darkBg).not.toBe("rgba(0, 0, 0, 0)");

  // 浅色模式下背景为纯白不透明（等待主题 transition-colors 完成）
  await page.getByRole("button", { name: "外观" }).click();
  await page.getByRole("button", { name: "浅色极简" }).click();
  await page.keyboard.press("Escape");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const dock = document.querySelector("[data-pool-pinned]");
        return dock ? getComputedStyle(dock).backgroundColor : "";
      }),
    )
    .toBe("rgb(255, 255, 255)");
});

async function openPreview(page: Page) {
  await page.getByRole("button", { name: "导出预览与设置" }).click();
  await page.getByText("导出预览与排版设置…").click();
  const dialog = page.getByRole("dialog", { name: "导出预览" });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function pasteImage(page: Page) {
  return page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!)));
    const data = new DataTransfer();
    data.items.add(new File([blob], "test.png", { type: "image/png" }));
    const event = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
    // Firefox 构造合成事件时会丢弃文件列表，显式注入同一份测试数据。
    if (!event.clipboardData?.items.length) Object.defineProperty(event, "clipboardData", { value: data });
    return document.activeElement!.dispatchEvent(event);
  });
}

test("预览隔离键盘、粘贴和后台操作，关闭后焦点、粘贴及撤销恢复", async ({ page }) => {
  await page.goto("/");
  const counter = page.getByTestId("ranked-counter");
  await expect(counter).toHaveText("已排 18 / 23");
  const dialog = await openPreview(page);
  const close = dialog.getByRole("button", { name: "关闭导出预览" });
  await expect(close).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(dialog.getByRole("button", { name: "下载 PNG" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  for (let i = 0; i < 8; i++) await page.keyboard.press("Tab");
  expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Enter");
  expect(await pasteImage(page)).toBe(true);
  await expect(page.locator("[inert] main")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "导出预览与设置" })).toBeFocused();
  await expect(counter).toHaveText("已排 18 / 23");
  expect(await pasteImage(page)).toBe(false);
  await expect(counter).toHaveText("已排 18 / 24");
  await page.keyboard.press("Control+z");
  await expect(counter).toHaveText("已排 18 / 23");
  await expect(page.locator("header [role=status]").filter({ hasText: "已保存" })).toBeVisible();
  await page.reload();
  await expect(counter).toHaveText("已排 18 / 23");
});

test("手动缩放不随内容开关或倍率复位，窄屏适应后缩小不会反向放大", async ({ page }) => {
  await page.goto("/");
  const dialog = await openPreview(page);
  const scale = dialog.getByText(/^\d+%$/);
  const fit = await scale.innerText();
  await dialog.getByRole("button", { name: "放大预览" }).click();
  const zoom = await scale.innerText();
  expect(zoom).not.toBe(fit);
  await dialog.getByLabel("作品名称").uncheck();
  await dialog.getByRole("button", { name: /3x/ }).click();
  await expect(scale).toHaveText(zoom);
  await page.setViewportSize({ width: 320, height: 568 });
  await dialog.getByRole("button", { name: "适应" }).click();
  await expect(dialog.getByRole("button", { name: "缩小预览" })).toBeDisabled();
});

test.describe("手机横屏导出", () => {
  test.use({ hasTouch: true, isMobile: process.env.PLAYWRIGHT_BROWSER !== "firefox" });
  for (const [width, height] of [[568, 320], [667, 375]]) {
    test(`${width}×${height} 可以切换布局、清晰度和片名并下载`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      const more = page.getByRole("button", { name: "更多操作" });
      await more.tap();
      await page.getByRole("button", { name: "导出预览与排版设置" }).tap();
      const dialog = page.getByRole("dialog", { name: "导出预览" });
      await dialog.getByRole("button", { name: /紧凑分享/ }).tap();
      await dialog.getByRole("button", { name: /1x/ }).tap();
      const names = dialog.getByLabel("作品名称");
      await names.tap();
      await expect(names).not.toBeChecked();
      const download = page.waitForEvent("download");
      await dialog.getByRole("button", { name: "下载 PNG" }).tap();
      const { width: w, height: h } = await readPngDims(await (await download).path());
      await expect(dialog.getByTestId("export-dimensions")).toHaveText(`${w} × ${h} px`);
      await dialog.getByRole("button", { name: "关闭导出预览" }).tap();
      await expect(more).toBeFocused();
    });
  }
});

test("关闭备注时快捷 PNG 与没有备注时一致，开启备注图标只影响分享画布", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("ranked-counter")).toHaveText("已排 18 / 23");
  const quickPng = async () => {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "导出高清图" }).click();
    return readFile(await (await download).path());
  };
  const before = await quickPng();
  await page.locator('[data-tier-label="夯"] [data-item-id]').first().dblclick();
  const editor = page.getByRole("dialog", { name: "编辑作品" });
  await editor.locator("textarea").fill("不分享的短评");
  await editor.getByText("保存修改").click();
  const mark = page.locator('main [title="不分享的短评"]');
  await expect(mark).toBeVisible();
  const region = await mark.evaluate((el) => {
    const base = el.closest("section")!.parentElement!.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: Math.round((r.x - base.x) * 2), y: Math.round((r.y - base.y) * 2), width: 40, height: 40 };
  });
  const after = await quickPng();
  expect(await countPixelChanges(page, before, after, region)).toBeLessThan(10);
  const dialog = await openPreview(page);
  const badge = dialog.getByLabel("备注图标");
  const icon = dialog.locator("[data-export-board] svg");
  await expect(badge).not.toBeChecked();
  await expect(icon).toHaveCount(0);
  await badge.check();
  await expect(icon).toHaveCount(1);
  await expect(dialog).not.toContainText("不分享的短评");
});

test("画布超限只显示一条警告，隐藏空档恢复下载", async ({ page }) => {
  await page.goto("/");
  const now = new Date().toISOString();
  const board = {
    id: "large", schemaVersion: 1, title: "档位超限", subtitle: "测试", year: 2026,
    mode: "movie", aspectRatio: "2:3", showTitles: true, unrankedIds: [],
    createdAt: now, updatedAt: now,
    items: {
      a: {
        id: "a", title: "作品", createdAt: now, source: "local",
        coverUrl: "data:image/svg+xml;base64," + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>').toString("base64"),
      },
    },
    tiers: Array.from({ length: 190 }, (_, i) => ({
      id: "t" + i, label: "第" + i + "档", color: "#EF4444", itemIds: i === 0 ? ["a"] : [],
    })),
  };
  await page.locator('input[accept*="json"]').setInputFiles({
    name: "large.json", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 1, type: "full-board", exportedAt: now, board })),
  });
  await expect(page.locator("main h1")).toHaveText(board.title);
  const dialog = await openPreview(page);
  const download = dialog.getByRole("button", { name: "下载 PNG" });
  await dialog.getByRole("button", { name: /3x/ }).click();
  await expect(dialog.getByText(/超过浏览器安全绘图上限/)).toHaveCount(1);
  await expect(dialog).not.toContainText("实际 1x");
  await expect(download).toBeDisabled();
  await dialog.getByLabel("保留空档位").uncheck();
  await expect(download).toBeEnabled();
  const file = page.waitForEvent("download");
  await download.click();
  const { width, height } = await readPngDims(await (await file).path());
  await expect(page.getByTestId("export-dimensions")).toHaveText(`${width} × ${height} px`);
  await expect(page.locator("[data-export-offscreen]")).toHaveCount(0);
});
