/**
 * 汉堡店网站在国内能打开的地址：https://burger.cooper-github-com.pages.dev
 *
 * The site itself lives at burger-azure-rho.vercel.app, which mainland China cannot reach at all.
 * This branch holds no copy of it: every request is passed on to the live site and the answer is
 * handed back, so a change to the site shows here by itself. The files the page takes from Google,
 * Unsplash and Wikimedia come through here too (/_ext/<host>/...), because some of them are blocked
 * in mainland China as well.
 */
const SITE = "https://burger-azure-rho.vercel.app";
const OUTSIDE = ["fonts.googleapis.com", "fonts.gstatic.com", "images.unsplash.com", "upload.wikimedia.org"];
const OUTSIDE_URL = new RegExp(`https://(${OUTSIDE.map((host) => host.replaceAll(".", "\\.")).join("|")})(?=[/"'\\\\>]|$)`, "g");
const PASS_ON = /^(accept|accept-language|user-agent|range|rsc|next-.*)$/;

const bringHome = (text) => text.replace(OUTSIDE_URL, "/_ext/$1");

function askHeaders(request) {
  const headers = new Headers();
  for (const [name, value] of request.headers) if (PASS_ON.test(name)) headers.set(name, value);
  return headers;
}

async function handBack(answer, home) {
  const headers = new Headers(answer.headers);
  headers.delete("set-cookie");
  headers.set("X-Robots-Tag", "noindex");
  const link = headers.get("link");
  if (link) headers.set("link", bringHome(link));
  const moved = headers.get("location");
  if (moved?.startsWith(SITE)) headers.set("location", moved.replace(SITE, home));

  const text = /^text\/(html|css|x-component)/.test(headers.get("content-type") ?? "");
  if (!text || !answer.body) return new Response(answer.body, { status: answer.status, headers });
  for (const name of ["content-length", "content-encoding", "etag"]) headers.delete(name);
  return new Response(bringHome(await answer.text()), { status: answer.status, headers });
}

export async function onRequest({ request }) {
  const { method } = request;
  if (method !== "GET" && method !== "HEAD") return new Response(null, { status: 405 });
  const url = new URL(request.url);
  const outside = url.pathname.match(/^\/_ext\/([^/]+)(\/.*)$/);

  if (!outside) {
    const answer = await fetch(SITE + url.pathname + url.search, { method, headers: askHeaders(request), redirect: "manual" });
    return handBack(answer, url.origin);
  }

  // Only this site's own pages may use this way to the outside files.
  if (!OUTSIDE.includes(outside[1]) || !request.headers.get("referer")?.startsWith(`${url.origin}/`)) {
    return new Response(null, { status: 403 });
  }
  const answer = await fetch(`https://${outside[1]}${outside[2]}${url.search}`, { method, headers: askHeaders(request) });
  if (!/^(text\/css|font\/|image\/|application\/font)/.test(answer.headers.get("content-type") ?? "")) {
    return new Response(null, { status: 502 });
  }
  return handBack(answer, url.origin);
}
