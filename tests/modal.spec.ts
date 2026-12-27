import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { DEMO_DISTRIBUTION } from "../src/lib/demo-data";

const initial = `已排 ${DEMO_DISTRIBUTION.rankedCount} / ${DEMO_DISTRIBUTION.totalCount}`;
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("ranked-counter")).toHaveText(initial);
});

async function assertIsolation(page: Page, name: string) {
  const modal = page.getByRole("dialog", { name });
  await expect(modal).toBeVisible();
  for (const key of ["Shift+Tab", ...Array(18).fill("Tab")]) {
    await page.keyboard.press(key);
    expect(await modal.evaluate(el => el.contains(document.activeElement))).toBe(true);
  }
  expect(await page.evaluate(async () => {
    const data = new DataTransfer();
    const blob = await new Promise<Blob>(resolve => document.createElement("canvas").toBlob(b => resolve(b!)));
    data.items.add(new File([blob], "clipboard.png", { type: "image/png" }));
    const event = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
    // Firefox 构造合成事件时会丢弃文件列表，显式注入同一份测试数据。
    if (!event.clipboardData?.items.length) Object.defineProperty(event, "clipboardData", { value: data });
    return document.activeElement!.dispatchEvent(event);
  })).toBe(true);
  await page.keyboard.press("Control+z");
  await expect(page.getByTestId("ranked-counter")).toHaveText(initial);
}

test("模板隔离键盘与图片粘贴，JSON 无意外图片，关闭恢复备份按钮", async ({ page }) => {
  const trigger = page.getByRole("button", { name: "备份与模板" });
  await trigger.click();
  await page.getByText("导出待排模板包 JSON").click();
  await assertIsolation(page, "导出分享模板包");
  await expect(page.locator("[inert] main")).toHaveCount(1);
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出模板包 JSON" }).click();
  const data = JSON.parse(await readFile(await (await file).path(), "utf8"));
  expect(Object.keys(data.board.items)).toHaveLength(DEMO_DISTRIBUTION.totalCount);
  expect(JSON.stringify(data.board.items)).not.toContain('"source":"paste"');
  await expect(trigger).toBeFocused();
  await page.reload();
  await expect(page.getByTestId("ranked-counter")).toHaveText(initial);
});

test("分享期间完成的旧传图保留在本地，不进入已打开的模板", async ({ page }) => {
  await page.evaluate(() => {
    const read = FileReader.prototype.readAsDataURL;
    FileReader.prototype.readAsDataURL = function (file) {
      document.addEventListener("resume-upload", () => read.call(this, file), { once: true });
    };
  });
  await page.locator('input[accept="image/*"]').first().setInputFiles({
    name: "pending.svg", mimeType: "image/svg+xml",
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'),
  });
  await page.getByRole("button", { name: "备份与模板" }).click();
  await page.getByText("导出待排模板包 JSON").click();
  await expect(page.getByRole("dialog", { name: "导出分享模板包" })).toBeVisible();
  await page.evaluate(() => document.dispatchEvent(new Event("resume-upload")));
  await expect(page.getByTestId("ranked-counter")).toHaveText(
    `已排 ${DEMO_DISTRIBUTION.rankedCount} / ${DEMO_DISTRIBUTION.totalCount + 1}`,
  );
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出模板包 JSON" }).click();
  const data = JSON.parse(await readFile(await (await file).path(), "utf8"));
  expect(Object.keys(data.board.items)).toHaveLength(DEMO_DISTRIBUTION.totalCount);
  await expect(page.getByAltText("pending")).toHaveCount(1);
});

test("榜单管理、搜索、编辑与裁剪隔离，Esc 只退出当前层", async ({ page }) => {
  for (const [button, label] of [["管理或切换年度榜单", "管理年度榜单"], ["添加作品", "在线搜索"]]) {
    const trigger = page.getByRole("button", { name: button, exact: true });
    await trigger.click();
    await assertIsolation(page, label);
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  }
  const edit = page.getByRole("button", { name: "编辑 沙丘纪事", exact: true });
  await edit.click();
  await assertIsolation(page, "编辑作品");
  await page.getByRole("dialog").locator("textarea").fill("仅在编辑中");
  const crop = page.getByRole("button", { name: "裁剪封面" });
  await crop.click();
  await assertIsolation(page, "裁剪封面");
  await page.keyboard.press("Escape");
  await expect(crop).toBeFocused();
  await expect(page.getByRole("dialog").locator("textarea")).toHaveValue("仅在编辑中");
  await page.keyboard.press("Escape");
  await expect(edit).toBeFocused();
  await page.reload();
  await expect(page.getByTestId("ranked-counter")).toHaveText(initial);
});

test.describe("低高度横屏", () => {
  test.use({ hasTouch: true, isMobile: process.env.PLAYWRIGHT_BROWSER !== "firefox" });
  for (const [width, height] of [[568, 320], [667, 375], [844, 390]]) {
    test(`${width}×${height} 模板与裁剪可见且按钮可触摸`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.getByRole("button", { name: width < 768 ? "更多操作" : "备份与模板" }).tap();
      await page.getByText("导出待排模板包 JSON").tap();
      const modal = page.getByRole("dialog");
      const close = modal.getByRole("button", { name: "关闭", exact: true });
      await expect(close).toBeInViewport({ ratio: 1 });
      await expect(modal.getByText("导出模板包 JSON")).toBeInViewport({ ratio: 1 });
      await modal.getByRole("checkbox").last().tap();
      await close.tap();
      await page.locator("[data-tier-id] [data-item-id]").first().tap();
      await modal.getByRole("button", { name: "裁剪封面" }).tap();
      await expect(modal.getByLabel("关闭裁剪")).toBeInViewport({ ratio: 1 });
      const apply = modal.getByText("应用裁剪");
      await expect(apply).toBeInViewport({ ratio: 1 });
      await apply.tap();
      await expect(page.getByRole("dialog", { name: "编辑作品" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("ranked-counter")).toHaveText(initial);
    });
  }
});
