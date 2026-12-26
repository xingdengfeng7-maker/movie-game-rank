import { z } from "zod";
import { search } from "@/lib/server/search";

const steam = z.object({
  items: z.array(z.object({
    id: z.number().int().positive(),
    type: z.string(),
    name: z.string(),
  })),
});

export function GET(request: Request) {
  return search(request, "https://store.steampowered.com/api/storesearch/",
    { l: "schinese", cc: "CN" }, "term", (body) =>
      steam.parse(body).items.filter((item) => item.type === "app").map(({ id, name }) => {
        const base = `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${id}/`;
        // 老游戏可能没有 2x 资源，按同方向回退。
        return {
          source: "steam",
          externalId: String(id),
          title: name,
          landscape: [base + "header_2x.jpg", base + "header.jpg"],
          portrait: [base + "library_600x900_2x.jpg", base + "library_600x900.jpg"],
        };
      }),
  );
}
