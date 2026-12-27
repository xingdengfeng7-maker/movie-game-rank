import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { DEMO_DISTRIBUTION } from "../src/lib/demo-data";

const saved = (p: Page) => p.locator("header [role=status]").filter({ hasText: "已保存" });
const manager = (p: Page) => p.getByRole("button", { name: "管理或切换年度榜单" });
const title = (p: Page) => p.locator("h1");

async function rename(p: Page, value: string) {
  await title(p).click();
  const input = p.locator("main input[type=text]").first();
  await input.fill(value);
  await input.press("Enter");
  await expect(title(p)).toHaveText(value);
}

test("读取暂时失败只允许重读，临时示例不会覆盖三份存档", async ({ page }) => {
  await page.goto("/");
  await page.getByText("开始我的榜单").click();
  await rename(page, "原始个人榜单");
  await expect(saved(page)).toBeVisible();
  await page.addInitScript(() => {
    if (sessionStorage.getItem("failed")) return;
    const get = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (key) {
      sessionStorage.setItem("failed", "1");
      IDBObjectStore.prototype.get = get;
      throw new DOMException(String(key), "UnknownError");
    };
  });
  await page.reload();
  const alert = page.locator("header [role=alert]");
  await expect(alert).toContainText("临时榜单");
  await expect(alert.getByText("重试保存")).toHaveCount(0);
  await alert.getByText("重试读取").click();
  await expect(title(page)).toHaveText("原始个人榜单");
  await manager(page).click();
  await expect(page.getByText("3 份榜单")).toBeVisible();
});

test("旧版数组迁移遇到写入中断时整笔回滚，重读可恢复原榜单和图片", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "备份与模板" }).click();
  const dl = page.waitForEvent("download");
  await page.getByText("导出完整备份 JSON").click();
  const board = JSON.parse(await readFile(await (await dl).path(), "utf8")).board;
  board.title = "历史榜单";
  delete board.cardDensity;
  delete board.tierStyle;
  // Playwright 每个用例均使用独立的临时浏览器上下文。
  await page.evaluate((b) => new Promise<void>((resolve, reject) => {
    const req = indexedDB.open("keyval-store");
    req.onsuccess = () => {
      const store = req.result.transaction("keyval", "readwrite").objectStore("keyval");
      store.delete("mgr_board_index_v2");
      store.put([b], "mgr_boards_v1");
      store.put(b.id, "mgr_active_board_id_v1");
      store.transaction.oncomplete = () => { req.result.close(); resolve(); };
      store.transaction.onabort = () => reject(store.transaction.error);
    };
  }), board);
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (key === "mgr_board_index_v2" && !sessionStorage.getItem("blocked")) {
        sessionStorage.setItem("blocked", "1");
        throw new DOMException("quota", "QuotaExceededError");
      }
      return put.call(this, value, key);
    };
  });
  await page.reload();
  await expect(page.locator("header [role=alert]")).toBeVisible();
  await page.getByText("重试读取").click();
  await expect(title(page)).toHaveText("历史榜单");
  await expect(page.locator("main img")).toHaveCount(DEMO_DISTRIBUTION.totalCount);
  await rename(page, "迁移后编辑");
  await expect(saved(page)).toBeVisible();
  await page.reload();
  await expect(title(page)).toHaveText("迁移后编辑");
});

test("空闲页面同步更新，另一标签页单纯切换榜单不回写榜单内容", async ({ page, context }) => {
  await page.goto("/");
  await expect(saved(page)).toBeVisible();
  const other = await context.newPage();
  await other.goto("/");
  await expect(saved(other)).toBeVisible();
  await rename(page, "独立电影榜");
  await expect(title(other)).toHaveText("独立电影榜");
  await other.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (v, key) {
      if (key !== "mgr_active_board_id_v1") throw new Error("切换不应写入榜单内容");
      return put.call(this, v, key);
    };
  });
  await manager(other).click();
  await other.getByText(/年度游戏 ·/).click();
  await expect(saved(other)).toBeVisible();
  await page.reload();
  await expect(title(page)).toContainText("游戏");
  await manager(page).click();
  await expect(page.getByText("独立电影榜")).toBeVisible();
});

test("不依赖广播也能阻止同榜覆盖，另存副本同时保留两份修改", async ({ context, page }) => {
  await context.addInitScript(() => { Reflect.deleteProperty(window, "BroadcastChannel"); });
  await page.goto("/");
  await expect(saved(page)).toBeVisible();
  const other = await context.newPage();
  await other.goto("/");
  await expect(saved(other)).toBeVisible();
  await rename(page, "甲的修改");
  await expect(saved(page)).toBeVisible();
  await rename(other, "乙的修改");
  await other.getByText("保留为副本").click();
  await expect(saved(other)).toBeVisible();
  await other.reload();
  await expect(title(other)).toHaveText("乙的修改（冲突副本）");
  await manager(other).click();
  await expect(other.getByText("甲的修改")).toBeVisible();
  await expect(other.getByText("3 份榜单")).toBeVisible();
});

test("不同页面分别编辑不同榜单，两处修改均保留", async ({ context, page }) => {
  await context.addInitScript(() => { Reflect.deleteProperty(window, "BroadcastChannel"); });
  await page.goto("/");
  await expect(saved(page)).toBeVisible();
  const other = await context.newPage();
  await other.goto("/");
  await manager(other).click();
  await other.getByText(/年度游戏 ·/).click();
  await Promise.all([rename(page, "甲的影单"), rename(other, "乙的游戏榜")]);
  await Promise.all([expect(saved(page)).toBeVisible(), expect(saved(other)).toBeVisible()]);
  await page.reload();
  await manager(page).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("甲的影单")).toBeVisible();
  await expect(dialog.getByText("乙的游戏榜")).toBeVisible();
});

test("过期页面不能删除刚刚在其他标签页更新的榜单", async ({ context, page }) => {
  await context.addInitScript(() => { Reflect.deleteProperty(window, "BroadcastChannel"); });
  await page.goto("/");
  await expect(saved(page)).toBeVisible();
  const stale = await context.newPage();
  await stale.goto("/");
  await expect(saved(stale)).toBeVisible();
  await manager(page).click();
  await page.getByText(/年度游戏 ·/).click();
  await rename(page, "更新后的游戏榜");
  await expect(saved(page)).toBeVisible();

  await manager(stale).click();
  const dialog = stale.getByRole("dialog");
  await dialog.getByRole("button", { name: /删除.*年度游戏/ }).click();
  await dialog.getByText("确认删除", { exact: true }).click();
  await stale.keyboard.press("Escape");
  await expect(stale.locator("header [role=alert]")).toContainText("冲突的删除将取消");
  await stale.getByText("取消过期删除").click();
  await expect(saved(stale)).toBeVisible();
  await expect(manager(stale).locator("span").last()).toHaveText("2");
  await stale.reload();
  await manager(stale).click();
  await expect(dialog.getByText("更新后的游戏榜")).toBeVisible();
});
