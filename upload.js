import { json, requireAdmin } from "../_shared/auth.js";

const MAX_SIZE = 10 * 1024 * 1024;
const TYPES = {
  "image/png": { ext: "png", signature: bytes => bytes.length >= 8 && [137,80,78,71,13,10,26,10].every((v,i) => bytes[i] === v) },
  "image/jpeg": { ext: "jpg", signature: bytes => bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 },
  "image/gif": { ext: "gif", signature: bytes => bytes.length >= 6 && new TextDecoder().decode(bytes.slice(0,6)).match(/^GIF8[79]a$/) },
  "image/webp": { ext: "webp", signature: bytes => bytes.length >= 12 && new TextDecoder().decode(bytes.slice(0,4)) === "RIFF" && new TextDecoder().decode(bytes.slice(8,12)) === "WEBP" }
};

export async function onRequestPost({ request, env }) {
  const denied = requireAdmin(request, env); if (denied) return denied;
  if (!env.BUCKET) return json({ error: "R2 未绑定：请将 R2 bucket 绑定变量命名为 BUCKET。" }, 500);

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return json({ error: "没有收到图片文件。" }, 400);
  if (file.size <= 0 || file.size > MAX_SIZE) return json({ error: "图片不能为空，且单张不能超过 10 MB。" }, 413);

  const spec = TYPES[file.type];
  if (!spec) return json({ error: "仅支持 PNG、JPG、GIF、WebP。为避免同源 SVG 脚本风险，暂不接受 SVG。" }, 415);
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (!spec.signature(bytes)) return json({ error: "文件内容与图片格式不匹配。" }, 415);

  const id = crypto.randomUUID().replaceAll("-", "");
  const key = `uploads/${id}.${spec.ext}`;
  await env.BUCKET.put(key, file.stream(), {
    httpMetadata: { contentType: file.type, cacheControl: "public, max-age=31536000, immutable" },
    customMetadata: { originalName: file.name.slice(0, 180), uploadedAt: new Date().toISOString() }
  });

  const url = new URL(`/uploads/${id}.${spec.ext}`, request.url).toString();
  return json({ key, name: file.name, size: file.size, type: file.type, url });
}
