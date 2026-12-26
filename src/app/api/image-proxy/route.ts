import { allowedImageUrl } from "@/lib/cover-url";
import { imageResponse, requestImage } from "@/lib/server/image-proxy";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = allowedImageUrl(new URL(request.url).searchParams.get("url") ?? "");
  if (!url) return Response.json({ message: "图片地址不在允许范围内" }, { status: 400 });
  try {
    return await imageResponse(await requestImage(url));
  } catch {
    return Response.json({ message: "无法获取封面，请稍后重试" }, { status: 502 });
  }
}
