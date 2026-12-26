import { expect, test, type Page, type Locator } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { DEMO_DISTRIBUTION } from "../src/lib/demo-data";

const errors = new WeakMap<Page, string[]>();
const currentYear = new Date().getFullYear();
const R = DEMO_DISTRIBUTION.rankedCount;
const U = DEMO_DISTRIBUTION.unrankedCount;
const T = DEMO_DISTRIBUTION.totalCount;
const T0 = DEMO_DISTRIBUTION.tierCounts[0];
const T4 = DEMO_DISTRIBUTION.tierCounts[4];

test.beforeEach(async ({ page }) => {
  const messages: string[] = [];
  errors.set(page, messages);
  page.on("pageerror", (error) => messages.push(error.message));
  await page.goto("/");
  await expect(page.getByTestId("ranked-counter")).toHaveText(`已排 ${R} / ${T}`);
});

test.afterEach(({ page }) => {
  expect(errors.get(page)).toEqual([]);
});

async function drag(page: Page, from: Locator, to: Locator, cancel = false) {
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
  await expect(page.locator("main img")).toHaveCount(T);
}

test("拖过多档只撤销一次，支持同档排序、重做和取消", async ({ page }) => {
  const pool = page.getByRole("region", { name: "待排作品池" });
  const first = page.locator('[data-tier-label="夯"]');
  const card = pool.locator("[data-item-id]").first();
  await drag(page, card, first, true);
  await expect(page.getByRole("button", { name: "撤销" })).toBeDisabled();
  await expect(card.locator("img")).toHaveAttribute("alt", "胶片旅人");

  await drag(page, card, first);
  await expect(first.locator("img")).toHaveCount(T0 + 1);
  await expect(first.getByAltText("胶片旅人")).toBeVisible();

  await page.keyboard.press("Control+z");
  await expect(first.locator("img")).toHaveCount(T0);
  await expect(card.locator("img")).toHaveAttribute("alt", "胶片旅人");

  await page.keyboard.press("Control+y");
  const cards = first.locator("[data-item-id]");
  await expect(cards).toHaveCount(T0 + 1);
  await drag(page, cards.last(), cards.first());
  await expect(cards.first().locator("img")).toHaveAttribute("alt", "胶片旅人");

  await page.keyboard.press("Control+z");
  await expect(cards.first().locator("img")).toHaveAttribute("alt", "沙丘纪事");
  await page.getByText("新增档位", { exact: true }).click();
  await expect(page.getByRole("button", { name: "重做" })).toBeDisabled();
});

test("切换电影和游戏榜（默认 2:3），动态年份新建自定义榜，历史相互隔离", async ({ page }) => {
  await page.getByText("新增档位", { exact: true }).click();
  const manager = page.getByRole("dialog", { name: "管理年度榜单" });
  await page.getByRole("button", { name: "管理或切换年度榜单" }).click();

  // 默认下拉为当前系统年份
  await expect(manager.getByRole("combobox", { name: "选择年份" })).toHaveValue(String(currentYear));

  // 切换到游戏榜并验证默认 2:3
  await manager.getByText(/年度游戏 · 从夯到拉/).click();
  await expect(page.locator("h1")).toContainText("年度游戏");
  await expect(page.getByRole("button", { name: "撤销" })).toBeDisabled();
  const gameRatioGroup = page.getByRole("group", { name: "封面比例切换" });
  await expect(gameRatioGroup.getByRole("button", { name: "2:3" })).toHaveClass(/bg-foreground/);

  // 使用自定义历史年份新建自定义榜
  await page.getByRole("button", { name: "管理或切换年度榜单" }).click();
  await manager.getByRole("spinbutton", { name: "自定义年份" }).fill("2019");
  await manager.getByRole("button", { name: "自定义", exact: true }).click();
  await manager.getByText("创建并切换").click();
  await expect(page.locator("h1")).toContainText("2019 个人万物");
  await expect(page.getByTestId("ranked-counter")).toHaveText("已排 0 / 0");

  // 刷新后历史年份榜单仍正常保留
  await expect(page.getByRole("status").filter({ hasText: "已保存" })).toBeVisible();
  await page.reload();
  await expect(page.locator("h1")).toContainText("2019 个人万物");

  // 切回电影榜，撤销只影响电影榜
  await page.getByRole("button", { name: "管理或切换年度榜单" }).click();
  await manager.getByText(/年度电影 · 从夯到拉/).click();
  await expect(page.locator("h1")).toContainText(`${currentYear} 年度电影`);
});

test("无密钥提示与本地传图入口", async ({ page }) => {
  await page.getByRole("button", { name: "在线搜索" }).click();
  const dialog = page.getByRole("dialog", { name: "在线搜索" });
  await dialog.getByRole("searchbox").fill("测试");
  await dialog.getByRole("button", { name: "搜索", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText("未配置 TMDB");
  const chooser = page.waitForEvent("filechooser");
  await dialog.getByText("本地传图").click();
  await (await chooser).setFiles({
    name: "本地海报.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"/>'),
  });
  await expect(page.getByAltText("本地海报")).toBeVisible();
});

test("中文搜索连续添加、裁剪、归档，2x PNG 不含编辑控件与固定底栏", async ({ page }) => {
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
    return route.fulfill({
      json: {
        results: [
          {
            source: "steam",
            externalId: "123",
            title: "测试游戏",
            landscape: [],
            portrait: [portrait],
          },
        ],
      },
    });
  });
  await page.route("**/api/image-proxy?*", (route) => {
    expect(new URL(route.request().url()).searchParams.get("url")).toBe(portrait);
    return route.fulfill({ contentType: "image/png", body: Buffer.from(img, "base64") });
  });

  await page.getByRole("button", { name: "添加作品" }).first().click();
  await page.getByText("游戏 · Steam").click();
  await page.getByRole("searchbox").fill("测试游戏");
  await page.getByRole("searchbox").press("Enter");
  await page.getByRole("button", { name: "添加 测试游戏" }).click();
  // 连续添加模式：不自动关闭，显示完成（已加 1）
  await expect(page.getByRole("button", { name: "完成（已加 1）" })).toBeVisible();
  await page.getByRole("button", { name: "完成（已加 1）" }).click();

  await expect(page.getByAltText("测试游戏")).toHaveAttribute("src", /^data:image\/webp/);
  await page.getByRole("button", { name: "编辑 测试游戏", exact: true }).click();
  await page.getByText("裁剪封面").click();
  await page.getByRole("slider").press("End");
  await page.getByRole("button", { name: "重置裁剪" }).click();
  await page.getByRole("slider").press("End");
  await page.getByText("应用裁剪").click();

  const dialog = page.getByRole("dialog", { name: "编辑作品" });
  await expect
    .poll(() =>
      dialog.locator("img").evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBe(200);
  await dialog.getByText("拉完了", { exact: true }).click();
  await dialog.getByText("保存修改").click();

  const cover = page.locator('[data-tier-label="拉完了"] img').last();
  await expect(cover).toBeVisible();
  const rect = (await cover.boundingBox())!;
  const board = (await page.locator("main section").first().locator("..").boundingBox())!;
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /导出高清图/ }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.png$/);
  const bytes = await readFile(await file.path());
  expect(bytes.readUInt32BE(16)).toEqual(Math.round(board.width * 2));
  const pixel = await page.evaluate(
    async ({ data, x, y }) => {
      const image = new Image();
      image.src = "data:image/png;base64," + data;
      await image.decode();
      const ctx = document.createElement("canvas").getContext("2d")!;
      ctx.drawImage(image, x, y, 1, 1, 0, 0, 1, 1);
      return [...ctx.getImageData(0, 0, 1, 1).data];
    },
    {
      data: bytes.toString("base64"),
      x: Math.round((rect.x - board.x) * 2 + rect.width),
      y: Math.round((rect.y - board.y) * 2 + rect.height),
    },
  );
  expect(pixel[0]).toBeLessThan(10);
  expect(pixel[1]).toBeGreaterThan(245);
  expect(pixel[2]).toBeGreaterThan(245);
});

test("完整备份保留备注，模板包隐私选项移除备注与重置副标题，旧版兼容且拒非法外链", async ({ page }) => {
  // 先给首张作品添加备注与自定义副标题
  await page.getByRole("button", { name: "编辑 沙丘纪事", exact: true }).click();
  const editDlg = page.getByRole("dialog", { name: "编辑作品" });
  await editDlg.locator("textarea").fill("我的私密年度第一短评");
  await editDlg.getByText("保存修改").click();

  await page.locator("main section p").first().click();
  const subInput = page.locator("main section input").first();
  await subInput.fill("含有个人主观评价的副标题");
  await subInput.press("Enter");

  const input = page.locator('input[accept*="json"]');

  // 1) 完整备份：保留备注、副标题与排名
  const fullDl = page.waitForEvent("download");
  await page.getByRole("button", { name: "备份与模板" }).click();
  await page.getByText("导出完整备份 JSON").click();
  const fullPkg = JSON.parse(await readFile(await (await fullDl).path(), "utf8"));
  const hasNoteInFull = Object.values(fullPkg.board.items).some(
    (item) => (item as { note?: string }).note === "我的私密年度第一短评",
  );
  expect(hasNoteInFull).toBe(true);
  expect(fullPkg.board.subtitle).toBe("含有个人主观评价的副标题");

  // 2) 模板包：默认隐私选项移除备注、重置副标题、不改动当前榜单
  await page.getByRole("button", { name: "备份与模板" }).click();
  await page.getByText("导出待排模板包 JSON").click();
  const tplModal = page.getByRole("dialog", { name: "导出分享模板包" });
  await expect(tplModal).toBeVisible();
  const tplDl = page.waitForEvent("download");
  await tplModal.getByRole("button", { name: "导出模板包 JSON" }).click();
  const tplPkg = JSON.parse(await readFile(await (await tplDl).path(), "utf8"));
  const hasNoteInTpl = Object.values(tplPkg.board.items).some(
    (item) => Boolean((item as { note?: string }).note),
  );
  expect(hasNoteInTpl).toBe(false);
  expect(tplPkg.board.subtitle).not.toBe("含有个人主观评价的副标题");
  // 当前正在编辑的榜单未被改动
  await expect(page.getByTestId("ranked-counter")).toHaveText(`已排 ${R} / ${T}`);

  // 3) 兼容旧版缺省 tierStyle / cardDensity 并拒绝非法外链
  delete fullPkg.board.tierStyle;
  delete fullPkg.board.cardDensity;
  fullPkg.board.title = "旧版备份";
  await input.setInputFiles({
    name: "board.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(fullPkg)),
  });
  await expect(page.locator("h1")).toHaveText("旧版备份");
  await expect(page.getByTestId("ranked-counter")).toHaveText(`已排 ${R} / ${T}`);

  fullPkg.board.items[Object.keys(fullPkg.board.items)[0]].coverUrl = "https://example.org/test.png";
  await input.setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(fullPkg)),
  });
  await expect(page.getByText(/无效的 v1 榜单文件/)).toBeVisible();
});

test("全部退回待排池可撤销，删除待排作品与删除榜单均有安全确认", async ({ page }) => {
  const clearRankedBtn = page.getByRole("button", { name: "全部退回待排池" });
  const pool = page.getByRole("region", { name: "待排作品池" });

  await expect(clearRankedBtn).toBeEnabled();
  await clearRankedBtn.click();
  await expect(page.getByTestId("ranked-counter")).toHaveText(`已排 0 / ${T}`);
  await expect(pool.locator("[data-item-id]")).toHaveCount(T);
  await expect(clearRankedBtn).toBeDisabled();

  await page.keyboard.press("Control+z");
  await expect(page.getByTestId("ranked-counter")).toHaveText(`已排 ${R} / ${T}`);
  await expect(pool.locator("[data-item-id]")).toHaveCount(U);

  // 删除待排作品需要确认（显示具体数量）
  await pool.getByRole("button", { name: "删除待排作品" }).click();
  await expect(pool.getByText(/确认删除待排池中的/)).toBeVisible();
  await pool.getByRole("button", { name: `确认删除 ${U} 项` }).click();
  await expect(pool.locator("[data-item-id]")).toHaveCount(0);
  await expect(page.getByTestId("ranked-counter")).toHaveText(`已排 ${R} / ${R}`);

  // 撤销恢复待排作品
  await page.keyboard.press("Control+z");
  await expect(pool.locator("[data-item-id]")).toHaveCount(U);

  // 删除榜单两步确认且提示不可撤销
  await page.getByRole("button", { name: "管理或切换年度榜单" }).click();
  const manager = page.getByRole("dialog", { name: "管理年度榜单" });
  await manager.getByRole("button", { name: /删除.*年度游戏/ }).click();
  await expect(manager.getByText(/删除整个榜单不可撤销/)).toBeVisible();
  await manager.getByRole("button", { name: "确认删除" }).click();
  await expect(manager.getByText(/年度游戏/)).toHaveCount(0);
});

test("全部档位编辑面板（含 NPC、拉完了、新增档位）在视口内完整可见且可操作", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByText("新增档位", { exact: true }).click();

  for (const label of ["夯", "NPC", "拉完了", "新档位"]) {
    const row = page.locator(`[data-tier-label="${label}"]`);
    await row.locator("button").first().click();
    const editor = page.locator("[data-tier-editor]");
    await expect(editor).toBeVisible();
    const box = (await editor.boundingBox())!;
    expect(box.y, `${label} top`).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height, `${label} bottom`).toBeLessThanOrEqual(900);
    expect(box.x, `${label} left`).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, `${label} right`).toBeLessThanOrEqual(1440);
    await expect(editor.getByRole("button", { name: "删除档位" })).toBeVisible();
    await expect(editor.getByRole("button", { name: "上移档位" })).toBeVisible();
    await expect(editor.getByRole("button", { name: "下移档位" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(editor).toBeHidden();
  }
});

test("外观设置切换不影响拖拽，待排池折叠展开正常", async ({ page }) => {
  await page.getByRole("button", { name: "外观" }).click();
  const panel = page.getByRole("dialog", { name: "外观设置" });
  await panel.getByRole("button", { name: /综艺描边体/ }).click();
  await panel.getByRole("button", { name: "浅色极简" }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator("html")).not.toHaveClass(/dark/);

  // 折叠与展开固定待排池
  await page.getByRole("button", { name: "收起待排池" }).click();
  await expect(page.getByRole("region", { name: "待排作品池" })).toHaveAttribute(
    "data-pool-collapsed",
    "true",
  );
  await page.getByRole("button", { name: "展开待排池" }).click();
  await expect(page.getByRole("region", { name: "待排作品池" })).toHaveAttribute(
    "data-pool-collapsed",
    "false",
  );

  // 切换样式与主题后仍可正常拖拽
  const pool = page.getByRole("region", { name: "待排作品池" });
  const target = page.locator('[data-tier-label="拉完了"]');
  await drag(page, pool.locator("[data-item-id]").first(), target);
  await expect(target.locator("img")).toHaveCount(T4 + 1);
});

test("IndexedDB 写入失败时显示持续可见提醒及重试/导出入口", async ({ page }) => {
  await page.addInitScript(() => {
    const orig = IDBObjectStore.prototype.put;
    Object.defineProperty(IDBObjectStore.prototype, "put", {
      value: function (...args: unknown[]) {
        if ((window as unknown as { __failIdb?: boolean }).__failIdb) {
          throw new DOMException("Quota exceeded mock", "QuotaExceededError");
        }
        return orig.apply(this, args as [unknown, IDBValidKey?]);
      },
      configurable: true,
    });
  });

  await page.goto("/");
  await expect(page.getByTestId("ranked-counter")).toHaveText(`已排 ${R} / ${T}`);
  await page.evaluate(() => {
    (window as unknown as { __failIdb?: boolean }).__failIdb = true;
  });

  await page.getByText("新增档位", { exact: true }).click();
  const alert = page.locator('header [role="alert"]');
  await expect(alert).toBeVisible();
  await expect(alert.getByRole("button", { name: "重试保存" })).toBeVisible();
  await expect(alert.getByRole("button", { name: "导出 JSON 备份" })).toBeVisible();

  // 恢复存储后点重试可成功保存
  await page.evaluate(() => {
    (window as unknown as { __failIdb?: boolean }).__failIdb = false;
  });
  await alert.getByRole("button", { name: "重试保存" }).click();
  await expect(alert).toBeHidden();
  await expect(page.getByRole("status").filter({ hasText: "已保存" })).toBeVisible();
});

test("移动端 390px 菜单不越界、360px 无横向溢出、可点选编辑并导出宽版 PNG", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "更多操作" }).click();
  const sheet = page.getByRole("dialog", { name: "更多操作" });
  await expect(sheet).toBeVisible();
  const box = (await sheet.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  await expect(sheet.getByText("导出完整备份 JSON")).toBeVisible();
  await page.keyboard.press("Escape");

  // 移动端导出仍生成宽版高清分享图（逻辑 1200px × 2x = 2400px 宽）
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出" }).click();
  const bytes = await readFile(await (await dl).path());
  expect(bytes.readUInt32BE(16)).toBeGreaterThanOrEqual(2000);

  // 360px 无横向滚动
  await page.setViewportSize({ width: 360, height: 800 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow).toBe(false);
});
