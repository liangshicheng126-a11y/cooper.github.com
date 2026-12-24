import { withTables } from "../../lib/db.js";
import { isOwner, logIn, logOut, sessionState, setUp } from "../../lib/auth.js";
import { recordHit } from "../../lib/hit.js";
import { recordStay } from "../../lib/stay.js";
import { getOwn, getSites, getStatus, getSummary, getUpdates, getVisits, saveUpdates, setBot, setOwn } from "../../lib/reports.js";

const HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const json = (data, status = 200, extra = {}) => Response.json(data, { status, headers: { ...HEADERS, ...extra } });

async function route(request, db) {
  const url = new URL(request.url);
  const name = `${request.method} ${url.pathname.replace(/\/$/, "")}`;

  if (name === "POST /api/hit") return recordHit(request, db);
  if (name === "POST /api/stay") return recordStay(request, db);
  if (name === "GET /api/session") return json(await sessionState(request, db));

  // Everything below changes or reveals something: only this page itself may ask.
  let body = {};
  if (request.method === "POST") {
    if (request.headers.get("origin") !== url.origin) return json({ error: "origin" }, 403);
    try {
      body = (await request.json()) ?? {};
    } catch {
      return json({ error: "input" }, 400);
    }
  }
  if (name === "POST /api/setup" || name === "POST /api/login") {
    const result = await (name.endsWith("setup") ? setUp : logIn)(request, db, body);
    if (result.error) return json({ error: result.error }, result.status);
    return json({ state: "in" }, 200, { "Set-Cookie": result.cookie });
  }
  if (!(await isOwner(request, db))) return json({ error: "signed-out" }, 401);

  const saved = (result) => json(result, result.error ? 400 : 200);
  switch (name) {
    case "POST /api/logout":
      return json({}, 200, { "Set-Cookie": await logOut(request, db) });
    case "GET /api/summary":
      return json(await getSummary(db, url.searchParams, request.cf));
    case "GET /api/visits":
      return json(await getVisits(db, url.searchParams));
    case "GET /api/sites":
      return json(await getSites(db, url.searchParams));
    case "GET /api/status":
      return json(await getStatus(db, url.searchParams));
    case "GET /api/own":
      return json(await getOwn(db));
    case "POST /api/own":
      return saved(await setOwn(db, body));
    case "POST /api/bot":
      return saved(await setBot(db, body));
    case "GET /api/updates":
      return json(await getUpdates(db, url.searchParams));
    case "POST /api/updates":
      return json(await saveUpdates(db, body));
    default:
      return json({ error: "not-found" }, 404);
  }
}

export async function onRequest({ request, env }) {
  try {
    return await withTables(env.DB, () => route(request.clone(), env.DB));
  } catch (error) {
    console.error(error);
    return json({ error: "server" }, 500);
  }
}
