import { json, requireAdmin } from "../_shared/auth.js";

export async function onRequestGet({ request, env }) {
  const denied = requireAdmin(request, env); if (denied) return denied;
  if (!env.BUCKET) return json({ error: "R2 未绑定。" }, 500);
  const result = await env.BUCKET.list({ prefix: "uploads/", limit: 1000 });
  const items = result.objects.map(obj => {
    const name = obj.customMetadata?.originalName || obj.key.split("/").pop();
    const path = obj.key.slice("uploads/".length);
    return {
      key: obj.key,
      name,
      size: obj.size,
      uploaded: obj.uploaded?.toISOString?.() || null,
      url: new URL(`/uploads/${encodeURIComponent(path)}`, request.url).toString()
    };
  }).sort((a,b) => (b.uploaded || "").localeCompare(a.uploaded || ""));
  return json({ items, truncated: result.truncated });
}
