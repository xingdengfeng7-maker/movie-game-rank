import { lookup } from "node:dns";
import { get } from "node:https";
import type { IncomingMessage } from "node:http";
import ipaddr from "ipaddr.js";

const MAX_BYTES = 4 * 1024 * 1024;
const formats = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]);

export function isPublicAddress(address: string): boolean {
  if (!ipaddr.isValid(address)) return false;
  const ip = ipaddr.parse(address);
  if (ip.range() !== "unicast") return false;
  return ip instanceof ipaddr.IPv4 || ip.match(ipaddr.IPv6.parse("2000::"), 3);
}

// 在 TLS 连接自身的 lookup 中校验全体 A/AAAA 结果，避免校验后再次解析域名。
export function requestImage(url: URL): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    get(url, {
      agent: false,
      signal: AbortSignal.timeout(10000),
      headers: { Accept: Array.from(formats).join(", ") },
      lookup(host, options, callback) {
        lookup(host, { all: true }, (error, addresses) => {
          if (error || !addresses.length || !addresses.every(({ address }) => isPublicAddress(address))) {
            callback(error ?? new Error("非公网地址"), "", 0);
            return;
          }
          if (options.all) callback(null, addresses);
          else callback(null, addresses[0].address, addresses[0].family);
        });
      },
    }, resolve).on("error", reject);
  });
}

export async function imageResponse(upstream: IncomingMessage): Promise<Response> {
  const type = upstream.headers["content-type"]?.split(";")[0].trim().toLowerCase();
  const fail = (message: string, status: number) => {
    upstream.destroy();
    return Response.json({ message }, { status });
  };
  // node:https 不自动跟随重定向。
  if (upstream.statusCode !== 200) return fail("封面暂不可用", 502);
  if (!type || !formats.has(type) || (upstream.headers["content-encoding"] ?? "identity") !== "identity") {
    return fail("不支持的图片格式", 415);
  }
  const tooLarge = () => fail("封面不能超过 4 MiB", 413);
  if (Number(upstream.headers["content-length"]) > MAX_BYTES) return tooLarge();

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of upstream) {
    size += chunk.length;
    if (size > MAX_BYTES) return tooLarge();
    chunks.push(chunk);
  }
  if (!size) return fail("封面为空", 502);
  return new Response(Buffer.concat(chunks), {
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
