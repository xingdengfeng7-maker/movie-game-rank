import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { DEMO_DISTRIBUTION } from "../src/lib/demo-data";

test("大规模榜单（10 / 30 / 60 / 100 项）渲染、持久化、撤销与安全导出稳定", async ({ page }) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  await expect(page.getByTestId("ranked-counter")).toHaveText(
    `已排 ${DEMO_DISTRIBUTION.rankedCount} / ${DEMO_DISTRIBUTION.totalCount}`,
  );

  const tinySvg = (idx: number) =>
    `data:image/svg+xml;base64,${Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="180"><rect width="120" height="180" fill="hsl(${(idx * 37) % 360},45%,28%)"/><text x="60" y="96" font-size="30" fill="#fff" text-anchor="middle">${idx + 1}</text></svg>`,
    ).toString("base64")}`;

  const tierLabels = ["夯", "顶级", "人上人", "NPC", "拉完了"];
  const input = page.locator('input[accept*="json"]');

  for (const size of [10, 30, 60, 100]) {
    const now = new Date().toISOString();
    const items: Record<string, unknown> = {};
    const tiers = tierLabels.map((label, i) => ({
      id: `t_${i}`,
      label,
      color: ["#EF4444", "#F97316", "#EAB308", "#22C55E", "#64748B"][i],
      itemIds: [] as string[],
    }));
    const unrankedIds: string[] = [];

    for (let i = 0; i < size; i += 1) {
      const id = `it_${i}`;
      items[id] = {
        id,
        title: `作品 ${i + 1}`,
        coverUrl: tinySvg(i),
        source: "demo",
        createdAt: now,
      };
      if (i < size - 4) {
        tiers[i % 5].itemIds.push(id);
      } else {
        unrankedIds.push(id);
      }
    }

    const pkg = {
      schemaVersion: 1,
      type: "full-board",
      exportedAt: now,
      board: {
        id: `b_${size}`,
        schemaVersion: 1,
        title: `规模测试 ${size} 部`,
        subtitle: "多行排布与导图验证",
        year: new Date().getFullYear(),
        mode: "movie",
        aspectRatio: "2:3",
        showTitles: true,
        tierStyle: "esports-italic",
        cardDensity: "compact",
        tiers,
        unrankedIds,
        items,
        createdAt: now,
        updatedAt: now,
      },
    };

    await input.setInputFiles({
      name: `scale-${size}.json`,
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(pkg)),
    });

    await expect(page.locator("h1")).toHaveText(`规模测试 ${size} 部`);
    await expect(page.getByTestId("ranked-counter")).toHaveText(`已排 ${size - 4} / ${size}`);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow, `size=${size} horizontal overflow`).toBe(false);

    // 验证 100 项下的撤销/重做与导出 PNG 均稳定
    if (size === 100) {
      await page.getByRole("button", { name: "全部退回待排池" }).click();
      await expect(page.getByTestId("ranked-counter")).toHaveText("已排 0 / 100");
      await page.keyboard.press("Control+z");
      await expect(page.getByTestId("ranked-counter")).toHaveText("已排 96 / 100");

      // 原始分布和全部集中在一个档位时，均逐张验证分段边界。
      for (const singleTier of [false, true]) {
        if (singleTier) {
          tiers[0].itemIds = tiers.flatMap(t => t.itemIds);
          tiers.slice(1).forEach(t => { t.itemIds = []; });
          pkg.board.title = "单档测试";
          await input.setInputFiles({
            name: "single.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(pkg)),
          });
          await expect(page.locator("h1")).toHaveText("单档测试");
        }
        const probes = await page.locator("main section").first().evaluate((section) => {
          const board = section.parentElement!.getBoundingClientRect();
          return Array.from(section.querySelectorAll("img"), (img) => {
            const rect = img.getBoundingClientRect();
            return {
              x: Math.round(2 * (rect.left - board.left + rect.width / 4)),
              y: Math.round(2 * (rect.top - board.top + rect.height / 4)),
              index: Number(img.alt.split(" ")[1]) - 1,
            };
          });
        });
        expect(probes).toHaveLength(96);
        const dl = page.waitForEvent("download");
        await page.getByRole("button", { name: /导出高清图/ }).click();
        const bytes = await readFile(await (await dl).path());
        expect(bytes.length).toBeGreaterThan(20000);
        const mismatches = await page.evaluate(async ({ png, probes }) => {
          const img = new Image();
          img.src = "data:image/png;base64," + png;
          await img.decode();
          const ctx = document.createElement("canvas").getContext("2d")!;
          return probes.filter(({ x, y, index }) => {
            ctx.drawImage(img, x, y, 1, 1, 0, 0, 1, 1);
            ctx.fillStyle = `hsl(${(index * 37) % 360},45%,28%)`;
            ctx.fillRect(1, 0, 1, 1);
            const pixels = ctx.getImageData(0, 0, 2, 1).data;
            return [0, 1, 2].some((i) => Math.abs(pixels[i] - pixels[i + 4]) > 3);
          });
        }, { png: bytes.toString("base64"), probes });
        expect(mismatches).toEqual([]);
        await expect(page.locator("[data-export-offscreen]")).toHaveCount(0);
      }

      // 重复下载仅复用当前配置的分享图。变更倍率或编辑榜单必须重新编码。
      await page.evaluate(() => {
        const encode = HTMLCanvasElement.prototype.toBlob;
        HTMLCanvasElement.prototype.toBlob = function (...args) {
          document.body.dataset.encodes = String(Number(document.body.dataset.encodes ?? 0) + 1);
          return encode.apply(this, args);
        };
      });
      const preview = async () => {
        await page.getByRole("button", { name: "导出预览与设置" }).click();
        await page.getByText("导出预览与排版设置…").click();
      };
      const download = async () => {
        const dl = page.waitForEvent("download");
        await page.getByRole("button", { name: "下载 PNG" }).click();
        return readFile(await (await dl).path());
      };
      await preview();
      const first = await download();
      expect((await download()).equals(first)).toBe(true);
      await expect(page.locator("body")).toHaveAttribute("data-encodes", "1");
      await page.getByRole("button", { name: /1x/ }).click();
      const smaller = await download();
      expect(smaller.readUInt32BE(16)).toBeLessThan(first.readUInt32BE(16));
      await page.keyboard.press("Escape");
      await page.locator("main h1").click();
      await page.locator("main section input").first().fill("修改后重新导出");
      await page.locator("main section input").first().press("Enter");
      await expect(page.locator("main h1")).toHaveText("修改后重新导出");
      await preview();
      expect((await download()).equals(smaller)).toBe(false);
      await expect(page.locator("body")).toHaveAttribute("data-encodes", "3");
      await expect(page.locator("[data-export-offscreen]")).toHaveCount(0);
    }
  }

  expect(errors).toEqual([]);
});
