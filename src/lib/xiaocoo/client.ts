import type { Language } from "@/locales/config";

export type ChatRole = "user" | "assistant" | "system";

export type ChatMessage = {
  role: ChatRole;
  content: string;
};

export const XIAOCOO_API_PATH = "/api/xiaocoo";
export const XIAOCOO_DEVICE_ID_KEY = "xiaocoo-device-id";

export function getXiaocooApiUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_XIAOCOO_API_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  return XIAOCOO_API_PATH;
}

/** Same answers by another way in, for networks that cannot reach the first one: functions/api/xiaocoo.js. */
const BACKUP_API_URL = "https://www.cooperliang.top/api/xiaocoo";
const ROUTE_CHECK_MS = 2500;

let route: Promise<string> | null = null;

/**
 * Mainland China cannot reach *.workers.dev, and a blocked address often hangs instead of failing.
 * So a small request that costs nothing asks first whether the direct way answers at all.
 */
export function chooseXiaocooRoute(): Promise<string> {
  route ??= (async () => {
    const direct = getXiaocooApiUrl();
    if (!/^https:/.test(direct)) return direct;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ROUTE_CHECK_MS);
    try {
      await fetch(direct, { cache: "no-store", signal: controller.signal });
      return direct;
    } catch {
      return BACKUP_API_URL;
    } finally {
      clearTimeout(timer);
    }
  })();
  return route;
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(XIAOCOO_DEVICE_ID_KEY)?.trim();
    if (existing) return existing.slice(0, 64);
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID().replace(/-/g, "")
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(XIAOCOO_DEVICE_ID_KEY, id);
    return id;
  } catch {
    return "anonymous";
  }
}

export async function streamXiaocooChat(
  messages: ChatMessage[],
  options?: {
    signal?: AbortSignal;
    language?: Language;
    visitorName?: string;
    deviceId?: string;
  }
): Promise<Response> {
  const url = await chooseXiaocooRoute();
  return fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept-Language": options?.language ?? "zh",
    },
    body: JSON.stringify({
      messages: messages.filter((m) => m.role === "user" || m.role === "assistant"),
      language: options?.language ?? "zh",
      visitorName: options?.visitorName?.trim() || undefined,
      deviceId: options?.deviceId?.trim() || undefined,
    }),
    signal: options?.signal,
  });
}

/** Parse OpenAI-compatible SSE and yield text deltas. */
export async function* readOpenAiSseStream(
  response: Response
): AsyncGenerator<string> {
  if (!response.body) return;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const raw of lines) {
      const line = raw.trim();
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      try {
        const json = JSON.parse(data) as {
          choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
          error?: { message?: string };
        };
        if (json.error?.message) {
          throw new Error(json.error.message);
        }
        const delta = json.choices?.[0]?.delta?.content;
        if (delta) yield delta;
      } catch (err) {
        if (err instanceof SyntaxError) continue;
        throw err;
      }
    }
  }
}
