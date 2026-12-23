export async function onRequestGet({ params, env }) {
  if (!env.BUCKET) return new Response("Storage unavailable", { status: 503 });
  const keyPart = params.key;
  if (typeof keyPart !== "string" || !/^[a-f0-9]{32}\.(png|jpg|gif|webp)$/.test(keyPart)) {
    return new Response("Not found", { status: 404 });
  }
  const object = await env.BUCKET.get(`uploads/${keyPart}`);
  if (!object) return new Response("Not found", { status: 404 });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("ETag", object.httpEtag);
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Content-Security-Policy", "default-src 'none'; sandbox");
  headers.set("Cross-Origin-Resource-Policy", "cross-origin");
  return new Response(object.body, { headers });
}
