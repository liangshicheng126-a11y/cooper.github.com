/**
 * Second way to 小coo's answers, at https://www.cooperliang.top/api/xiaocoo (Cloudflare Pages runs
 * this folder by itself on every push). The answer service lives on *.workers.dev, which mainland
 * China cannot reach at all; this address only hands the question on and streams the answer back.
 * The website uses it when the direct way does not answer, see src/lib/xiaocoo/client.ts.
 */
const SERVICE = "https://xiaocoo-chat.cooperliang.workers.dev/";
const SITES = new Set(["https://cooperliang.top", "https://www.cooperliang.top"]);
const MAX_BYTES = 200_000;

export async function onRequest({ request }) {
  const { method } = request;
  if (!["GET", "POST", "OPTIONS"].includes(method)) return new Response(null, { status: 405 });
  if (method === "POST") {
    if (!SITES.has(request.headers.get("origin") ?? "")) return new Response(null, { status: 403 });
    if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) return new Response(null, { status: 413 });
  }
  const headers = new Headers();
  for (const name of ["origin", "content-type", "accept-language", "user-agent"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const answer = await fetch(SERVICE, { method, headers, body: method === "POST" ? request.body : undefined });
  const reply = new Response(answer.body, answer);
  reply.headers.set("Cache-Control", "no-cache, no-transform");
  return reply;
}
