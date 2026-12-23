import { json, requireAdmin } from "../_shared/auth.js";

export async function onRequestPost({ request, env }) {
  const denied = requireAdmin(request, env); if (denied) return denied;
  if (!env.BUCKET) return json({ error: "R2 未绑定。" }, 500);
  const body = await request.json().catch(() => null);
  const key = body?.key;
  if (typeof key !== "string" || !/^uploads\/[a-f0-9]{32}\.(png|jpg|gif|webp)$/.test(key)) {
    return json({ error: "图片标识无效。" }, 400);
  }
  await env.BUCKET.delete(key);
  return json({ success: true });
}
