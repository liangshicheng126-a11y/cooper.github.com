/** 和服务器说话的地方。密码先在浏览器里加密，原文不会发出去。 */

export class ApiError extends Error {
  constructor(code, status) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

async function call(path, options) {
  let response;
  try {
    response = await fetch(`/api/${path}`, { credentials: "same-origin", ...options });
  } catch {
    throw new ApiError("offline", 0);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(data.error ?? "server", response.status);
  return data;
}

export const get = (path, params) => call(params ? `${path}?${new URLSearchParams(params)}` : path);
export const post = (path, body = {}) =>
  call(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

const toHex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const newSalt = () => toHex(crypto.getRandomValues(new Uint8Array(16)));

export async function passwordKey(password, salt) {
  const encode = (text) => new TextEncoder().encode(text);
  const material = await crypto.subtle.importKey("raw", encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: encode(salt), iterations: 600_000 },
    material,
    256,
  );
  return toHex(bits);
}
