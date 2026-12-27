import { expect, test, type Locator, type Page } from "@playwright/test";
import { DEMO_DISTRIBUTION } from "../src/lib/demo-data";

const R = DEMO_DISTRIBUTION.rankedCount;
const T = DEMO_DISTRIBUTION.totalCount;
const T2 = DEMO_DISTRIBUTION.tierCounts[2];
const pool = (p: Page) => p.getByRole("region", { name: "待排作品池" });

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("ranked-counter")).toHaveText(`已排 ${R} / ${T}`);
});

test("固定待排池按密度、建卡、确认条和折叠高度留白，平板入口可用", async ({ page }) => {
  const addTier = page.getByText("新增档位", { exact: true });
  async function checkBottom() {
    await expect.poll(async () => page.evaluate(() => {
      window.scrollTo(0, document.body.scrollHeight);
      const button = Array.from(document.querySelectorAll("button"))
        .find((el) => el.textContent?.trim() === "新增档位")!;
      const r = button.getBoundingClientRect();
      const dock = document.querySelector("[data-pool-pinned]")!.getBoundingClientRect();
      return r.bottom <= dock.top && button.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2));
    })).toBe(true);
    await addTier.click({ trial: true });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole("button", { name: "外观" }).click();
  await page.getByRole("button", { name: /宽松/ }).click();
  await page.keyboard.press("Escape");
  for (const viewport of [{ width: 1280, height: 720 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(viewport);
    await checkBottom();
    await pool(page).getByRole("button", { name: "手动建卡" }).click();
    await checkBottom();
    await pool(page).getByRole("button", { name: "删除待排作品" }).click();
    await checkBottom();
    await pool(page).getByRole("button", { name: "删除待排作品" }).click();
    await pool(page).getByRole("button", { name: "手动建卡" }).click();
    await page.getByRole("button", { name: "收起待排池" }).click();
    await checkBottom();
    await page.getByRole("button", { name: "展开待排池" }).click();
  }
  await page.getByRole("button", { name: "全部退回待排池" }).click();
  await expect(page.getByTestId("ranked-counter")).toHaveText(`已排 0 / ${T}`);
});

test("搜索按来源与作品 ID 去重，确认后再加一份且统计准确", async ({ page }) => {
  const img = await page.evaluate(() => document.createElement("canvas").toDataURL().split(",")[1]);
  await page.route("**/api/search/game?*", (route) => route.fulfill({
    json: { results: ["steam", "bangumi"].map((source) => ({
      title: "同名游戏", source, externalId: "123", landscape: [],
      portrait: ["https://shared.fastly.steamstatic.com/test.jpg"],
    })) },
  }));
  await page.route("**/api/image-proxy?*", (route) => route.fulfill({
    contentType: "image/png", body: Buffer.from(img, "base64"),
  }));
  async function search() {
    await page.getByRole("button", { name: "添加作品" }).click();
    await page.getByText("游戏 · Steam").click();
    await page.getByRole("searchbox").fill("同名游戏");
    await page.getByRole("searchbox").press("Enter");
  }
  const choices = page.getByRole("button", { name: "添加 同名游戏" });
  await search();
  await choices.first().click();
  await expect(page.getByText("完成（已加 1）")).toBeVisible();
  await choices.first().click();
  await expect(page.getByText("再次添加")).toBeVisible();
  await expect(page.getByTestId("ranked-counter")).toHaveText(`已排 ${R} / ${T + 1}`);
  await page.getByText("取消", { exact: true }).click();
  await choices.last().click();
  await page.getByText("完成（已加 2）").click();
  await search();
  await choices.first().click();
  await page.getByText("再次添加").click();
  await expect(page.getByText("完成（已加 1）")).toBeVisible();
  await choices.first().click();
  await page.getByText("再次添加").click();
  await page.getByText("完成（已加 2）").click();
  await expect(pool(page).getByAltText("同名游戏")).toHaveCount(4);
});

test("搜索降级可重试，高清封面失败后普通封面可添加、保存并重新加载", async ({ page }) => {
  const img = await page.evaluate(() => document.createElement("canvas").toDataURL().split(",")[1]);
  let queries = 0;
  let retried = false;
  await page.route("**/api/search/game?*", route => route.fulfill({
    json: ++queries === 1 ? { results: [], code: "PARTIAL_RESULTS", message: "Bangumi 暂不可用" }
      : { results: [{
        title: "封面回退", source: "steam", externalId: "456", landscape: [],
        portrait: ["hd.jpg", "standard.jpg", "fallback.jpg"].map(file => "https://shared.fastly.steamstatic.com/" + file),
      }] },
  }));
  await page.route("**/api/image-proxy?*", route => {
    const req = route.request();
    if (req.url().includes("hd.jpg") || (req.url().includes("standard.jpg") && req.resourceType() === "fetch")) {
      return route.fulfill({ status: 502 });
    }
    if (req.url().includes("fallback.jpg")) retried = true;
    return route.fulfill({ contentType: "image/png", body: Buffer.from(img, "base64") });
  });
  await page.getByRole("button", { name: "添加作品" }).click();
  await page.getByText("游戏 · Steam").click();
  await page.getByRole("searchbox").fill("封面回退");
  await page.getByRole("searchbox").press("Enter");
  await expect(page.getByRole("dialog").getByRole("status")).toContainText("Bangumi 暂不可用");
  await page.getByRole("button", { name: "重试" }).click();
  const choice = page.getByRole("button", { name: "添加 封面回退" });
  await expect(choice.locator("img")).toHaveAttribute("src", /standard\.jpg/);
  await choice.click();
  await page.getByText("完成（已加 1）").click();
  expect(retried).toBe(true);
  await expect(pool(page).getByAltText("封面回退")).toBeVisible();
  await expect(page.locator("header [role=status]").filter({ hasText: "已保存" })).toBeVisible();
  await page.reload();
  await expect(pool(page).getByAltText("封面回退")).toHaveAttribute("src", /^data:image/);
});

for (const key of ["Enter", "Space"]) {
  test(`卡片内按钮用 ${key} 操作不触发排序，卡片本身仍可键盘拖动`, async ({ page }) => {
    const card = page.locator("[data-item-id]").filter({ has: page.getByAltText("沙丘纪事") }).first();
    const edit = page.getByRole("button", { name: "编辑 沙丘纪事", exact: true });
    await card.focus();
    await page.keyboard.press("Tab");
    await expect(edit).toBeFocused();
    await page.keyboard.press(key);
    await expect(page.getByRole("dialog", { name: "编辑作品" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(edit).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "退回待排池 沙丘纪事", exact: true })).toBeFocused();
    await page.keyboard.press(key);
    await expect(page.getByTestId("ranked-counter")).toHaveText(`已排 ${R - 1} / ${T}`);
    await page.keyboard.press("Control+z");
    await expect(page.getByTestId("ranked-counter")).toHaveText(`已排 ${R} / ${T}`);
    await card.press(key);
    await expect(card).toHaveAttribute("aria-pressed", "true");
    // KeyboardSensor 在下一轮任务才注册 keydown，等该任务执行后再发送 Esc。
    await page.evaluate(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
    await page.keyboard.press("Escape");
    await expect(card).not.toHaveAttribute("aria-pressed", "true");
  });
}

test("窄屏保存反馈可见，更多操作不越界", async ({ page }) => {
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.locator("header [role=status]").filter({ hasText: "已保存" })).toBeInViewport({ ratio: 1 });
    if (width < 768) {
      const more = page.getByRole("button", { name: "更多操作" });
      await expect(more).toBeInViewport({ ratio: 1 });
      await more.click();
      await expect(page.getByText("已保存至当前浏览器", { exact: true })).toBeVisible();
      await page.keyboard.press("Escape");
    }
  }
});

test.describe("手机触摸操作", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: process.env.PLAYWRIGHT_BROWSER !== "firefox" });

  async function swipe(page: Page, from: Locator, hold: boolean) {
    test.skip(page.context().browser()?.browserType().name() !== "chromium", "连续触摸注入需要 Chromium CDP");
    const rect = (await from.boundingBox())!;
    const x = Math.round(rect.x + rect.width / 2);
    const y = Math.round(rect.y + rect.height / 2);
    const client = await page.context().newCDPSession(page);
    try {
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      if (hold) await expect(from).toHaveAttribute("aria-pressed", "true");
      for (let i = 1; i <= 16; i++) {
        await client.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: Math.round(x + (260 - x) * i / 16), y: Math.round(y + (265 - y) * i / 16) }],
        });
      }
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } finally {
      await client.detach();
    }
  }

  test("点击卡片右上角只打开编辑，不会误删或退回", async ({ page }) => {
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.getByRole("button", { name: /^待排池 \(/ }).tap();
      for (const card of [pool(page).locator("[data-item-id]").first(), page.locator("[data-tier-id] [data-item-id]").first()]) {
        const r = (await card.boundingBox())!;
        await page.touchscreen.tap(r.x + r.width - 15, r.y + 15);
        await expect(page.getByRole("dialog", { name: "编辑作品" })).toBeVisible();
        await page.getByRole("dialog").getByText("取消", { exact: true }).tap();
        await expect(page.getByTestId("ranked-counter")).toHaveText(`已排 ${R} / ${T}`);
      }
      await page.getByRole("button", { name: "关闭待排池" }).tap();
    }
  });

  for (const source of ["待排池", "人上人"]) {
    test(source + "长按纵向拖入夯档", async ({ page }) => {
      if (source === "待排池") await page.getByRole("button", { name: /^待排池 \(/ }).tap();
      const parent = source === "待排池" ? pool(page) : page.locator('[data-tier-label="人上人"]');
      const card = parent.locator("[data-item-id]").first();
      const title = await card.locator("img").getAttribute("alt");
      await swipe(page, card, true);
      await expect(page.locator('[data-tier-label="夯"]').getByAltText(title!)).toBeVisible();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      expect(await page.evaluate(() => scrollY)).toBe(0);
    });
  }

  test("普通滑动只滚动页面", async ({ page }) => {
    const source = page.locator('[data-tier-label="人上人"] [data-item-id]');
    await swipe(page, source.first(), false);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    await expect(source).toHaveCount(T2);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});
