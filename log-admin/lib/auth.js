/**
 * One password, one owner. The browser stretches the password (PBKDF2) before sending it,
 * so the password itself never reaches the server; the database keeps only a hash of that.
 */

/** SHA-256 of the one-time code in the setup link. It works only while no password is set. */
const SETUP_CODE_HASH = "cbb9df3891bc57478e2e4e62a51b8f76b5c895119f181b87982ca657f3a16fb8";

const COOKIE = "log_session";
const SESSION_MS = 30 * 86_400_000;
const FAIL_WINDOW_MS = 15 * 60_000;
const MAX_FAILS = 8;

const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const sha256 = async (text) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));

function sameHash(a, b) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

function readCookie(request) {
  const match = (request.headers.get("cookie") ?? "").match(/(?:^|;\s*)log_session=([a-f0-9]{64})(?:;|$)/);
  return match?.[1];
}

export async function isOwner(request, db) {
  const token = readCookie(request);
  if (!token) return false;
  const row = await db
    .prepare("SELECT 1 FROM sessions WHERE id = ? AND expires_at > ?")
    .bind(await sha256(token), Date.now())
    .first();
  return row !== null;
}

const getPassword = async (db) => {
  const row = await db.prepare("SELECT value FROM settings WHERE key = 'password'").first();
  return row ? JSON.parse(row.value) : null;
};

export async function sessionState(request, db) {
  if (await isOwner(request, db)) return { state: "in" };
  const password = await getPassword(db);
  return password ? { state: "login", salt: password.salt } : { state: "setup" };
}

async function openSession(db) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const now = Date.now();
  await db.batch([
    db.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now),
    db.prepare("INSERT INTO sessions (id, expires_at) VALUES (?, ?)").bind(await sha256(token), now + SESSION_MS),
  ]);
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_MS / 1000}`;
}

const isKey = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const isSalt = (value) => typeof value === "string" && /^[a-f0-9]{32}$/.test(value);

/** Counts wrong tries per network address; the address is kept only as a hash, for a day. */
async function tooManyFails(request, db) {
  const ip = await sha256(`login:${request.headers.get("cf-connecting-ip") ?? ""}`);
  const row = await db
    .prepare("SELECT COUNT(*) AS n FROM login_fails WHERE ip = ? AND at > ?")
    .bind(ip, Date.now() - FAIL_WINDOW_MS)
    .first();
  const fail = () =>
    db.batch([
      db.prepare("DELETE FROM login_fails WHERE at < ?").bind(Date.now() - 86_400_000),
      db.prepare("INSERT INTO login_fails (ip, at) VALUES (?, ?)").bind(ip, Date.now()),
    ]);
  return { blocked: row.n >= MAX_FAILS, fail };
}

export async function setUp(request, db, body) {
  const { blocked, fail } = await tooManyFails(request, db);
  if (blocked) return { error: "blocked", status: 429 };
  if (await getPassword(db)) return { error: "done", status: 409 };
  if (typeof body.code !== "string" || !sameHash(await sha256(body.code), SETUP_CODE_HASH)) {
    await fail();
    return { error: "code", status: 403 };
  }
  if (!isKey(body.key) || !isSalt(body.salt)) return { error: "input", status: 400 };
  const value = JSON.stringify({ salt: body.salt, hash: await sha256(body.key) });
  const saved = await db
    .prepare("INSERT INTO settings (key, value) VALUES ('password', ?) ON CONFLICT (key) DO NOTHING")
    .bind(value)
    .run();
  if (saved.meta.changes !== 1) return { error: "done", status: 409 };
  return { cookie: await openSession(db) };
}

export async function logIn(request, db, body) {
  const { blocked, fail } = await tooManyFails(request, db);
  if (blocked) return { error: "blocked", status: 429 };
  const password = await getPassword(db);
  if (!password || !isKey(body.key) || !sameHash(await sha256(body.key), password.hash)) {
    await fail();
    return { error: "password", status: 401 };
  }
  return { cookie: await openSession(db) };
}

export async function logOut(request, db) {
  const token = readCookie(request);
  if (token) await db.prepare("DELETE FROM sessions WHERE id = ?").bind(await sha256(token)).run();
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}
