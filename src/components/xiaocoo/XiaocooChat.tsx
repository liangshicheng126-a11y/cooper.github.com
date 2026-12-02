"use client";

import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import { motion, type Transition } from "framer-motion";
import { ArrowUp, Check, Copy, Loader2, Mail, RotateCcw } from "lucide-react";
import WeChatIcon from "@/components/icons/WeChatIcon";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/locales/LanguageProvider";
import useMotionTier from "@/hooks/useMotionTier";
import usePrefersReducedMotion from "@/hooks/usePrefersReducedMotion";
import { shouldUseGsap } from "@/lib/motion";
import {
  findCannedReply,
  getCannedReply,
  XIAOCOO_SUGGESTION_IDS,
  type CannedReplyId,
} from "@/lib/xiaocoo/cannedReplies";
import {
  chatErrorCode,
  chatErrorMessage,
  type ChatErrorCode,
} from "@/lib/xiaocoo/localization";
import {
  getOrCreateDeviceId,
  readOpenAiSseStream,
  streamXiaocooChat,
  type ChatMessage,
} from "@/lib/xiaocoo/client";

type UiMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

const VISITOR_NAME_KEY = "xiaocoo-visitor-name";
const MESSAGES_KEY = "xiaocoo-chat-messages";
const MAX_NAME_LEN = 40;
const MAX_STORED_MESSAGES = 40;
const CANNED_THINK_MS = 800;
const CANNED_THINK_REDUCED_MS = 300;
const CONTACT_EMAIL = "liangshicheng303@126.com";
const CONTACT_WECHAT = "llqsc1122";
const COMPOSER_MAX_HEIGHT = 160;

class ChatRequestError extends Error {
  constructor(readonly code: ChatErrorCode) {
    super(code);
    this.name = "ChatRequestError";
  }
}

const BUBBLE_TRANSITION: Transition = {
  duration: 0.28,
  ease: [0.16, 1, 0.3, 1],
};

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = window.setTimeout(() => resolve(), ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function loadStoredMessages(): UiMessage[] {
  try {
    const raw = sessionStorage.getItem(MESSAGES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const out: UiMessage[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const role = (item as { role?: unknown }).role;
      const content = (item as { content?: unknown }).content;
      const id = (item as { id?: unknown }).id;
      if (role !== "user" && role !== "assistant") continue;
      if (typeof content !== "string" || !content.trim()) continue;
      out.push({
        id: typeof id === "string" ? id : uid(),
        role,
        content,
      });
      if (out.length >= MAX_STORED_MESSAGES) break;
    }
    return out;
  } catch {
    return [];
  }
}

function persistMessages(messages: UiMessage[]) {
  try {
    const slim = messages
      .filter((m) => m.content.trim())
      .slice(-MAX_STORED_MESSAGES)
      .map(({ id, role, content }) => ({ id, role, content }));
    sessionStorage.setItem(MESSAGES_KEY, JSON.stringify(slim));
  } catch {
    /* private mode / quota */
  }
}

/** Light formatting for replies: **bold**, e-mail addresses and links become tappable. */
const RICH_TOKEN =
  /(\*\*[^*\n]+\*\*|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|https?:\/\/[^\s，。、）)]+|cooperliang\.top(?:\/[^\s，。、）)]*)?)/g;

function renderRich(text: string): ReactNode {
  const parts = text.split(RICH_TOKEN);
  return parts.map((part, index) => {
    if (!part) return null;
    if (index % 2 === 0) return <Fragment key={index}>{part}</Fragment>;
    if (part.startsWith("**")) {
      return (
        <strong key={index} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    const isEmail = part.includes("@") && !part.startsWith("http");
    const href = isEmail ? `mailto:${part}` : part.startsWith("http") ? part : `https://${part}`;
    return (
      <a
        key={index}
        href={href}
        className="xiaocoo-link"
        target={isEmail ? undefined : "_blank"}
        rel={isEmail ? undefined : "noopener noreferrer"}
      >
        {part}
      </a>
    );
  });
}

function XiaocooAvatar({ size = "md", live = false }: { size?: "sm" | "md" | "lg"; live?: boolean }) {
  return (
    <span className={cn("xiaocoo-avatar", `xiaocoo-avatar--${size}`)} aria-hidden>
      <span className="xiaocoo-avatar__orb" />
      <span className="xiaocoo-avatar__label">coo</span>
      {live && <span className="xiaocoo-avatar__live" />}
    </span>
  );
}

async function copyText(value: string) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.readOnly = true;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

function bubbleMotion(role: "user" | "assistant", enabled: boolean) {
  if (!enabled) {
    return {
      initial: false as const,
      animate: { opacity: 1 },
      transition: { duration: 0 },
      style: undefined as CSSProperties | undefined,
    };
  }
  const isUser = role === "user";
  return {
    initial: {
      opacity: 0,
      scale: 0.98,
      x: isUser ? 8 : -8,
      y: 8,
    },
    animate: { opacity: 1, scale: 1, x: 0, y: 0 },
    transition: BUBBLE_TRANSITION,
    style: {
      transformOrigin: isUser ? "bottom right" : "bottom left",
    } as CSSProperties,
  };
}

export default function XiaocooChat() {
  const { t, language, mounted } = useTranslation();
  const tier = useMotionTier();
  const reduced = usePrefersReducedMotion();
  const useMotion = shouldUseGsap(reduced) && tier !== "minimal";

  const [visitorName, setVisitorName] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<ChatErrorCode | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [wechatCopied, setWechatCopied] = useState(false);
  /** A question picked on the name gate; it is sent as soon as the visitor has a name. */
  const [pendingAsk, setPendingAsk] = useState<{ id: CannedReplyId; label: string } | null>(null);
  const sendRef = useRef<((text: string, suggestionId?: CannedReplyId) => Promise<void>) | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const layoutRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Set when the visitor just entered their name, so the chat can scroll into view once. */
  const justJoinedRef = useRef(false);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const deviceIdRef = useRef<string>("anonymous");
  const useMotionRef = useRef(useMotion);
  useMotionRef.current = useMotion;

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(VISITOR_NAME_KEY)?.trim();
      if (saved) {
        setVisitorName(saved.slice(0, MAX_NAME_LEN));
        setNameDraft(saved.slice(0, MAX_NAME_LEN));
      }
      setMessages(loadStoredMessages());
      deviceIdRef.current = getOrCreateDeviceId();
    } catch {
      /* private mode */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    persistMessages(messages);
  }, [messages, hydrated]);

  useEffect(() => {
    if (visitorName) return;
    nameInputRef.current?.focus();
  }, [visitorName, mounted]);

  useEffect(() => {
    const transcript = transcriptRef.current;
    if (!transcript) return;
    transcript.scrollTo({
      top: transcript.scrollHeight,
      behavior: useMotion ? "smooth" : "auto",
    });
  }, [messages, streaming, useMotion]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  /* Composer grows with its content up to a few lines. */
  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, COMPOSER_MAX_HEIGHT)}px`;
  }, [input, visitorName]);

  /* After the name gate, bring the whole chat (including the composer) into view. */
  useEffect(() => {
    if (!visitorName || !justJoinedRef.current) return;
    justJoinedRef.current = false;
    const frame = requestAnimationFrame(() => {
      layoutRef.current?.scrollIntoView({
        block: "end",
        behavior: useMotionRef.current ? "smooth" : "auto",
      });
      if (!window.matchMedia("(max-width: 767px)").matches) {
        composerRef.current?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [visitorName]);

  /* Send the question picked on the name gate once the chat is open. */
  useEffect(() => {
    if (!visitorName || !pendingAsk) return;
    const ask = pendingAsk;
    setPendingAsk(null);
    void sendRef.current?.(ask.label, ask.id);
  }, [visitorName, pendingAsk]);

  if (!mounted || !hydrated) return null;

  const normalizedDraft = () => nameDraft.replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LEN);

  const joinAs = (name: string) => {
    justJoinedRef.current = true;
    setVisitorName(name);
    try {
      sessionStorage.setItem(VISITOR_NAME_KEY, name);
    } catch {
      /* ignore */
    }
  };

  const commitName = (event: FormEvent) => {
    event.preventDefault();
    const name = normalizedDraft();
    if (!name) return;
    joinAs(name);
  };

  /** Clicking a sample question on the gate: send it right away if a name is typed, otherwise ask for the name first. */
  const askFromGate = (suggestion: { id: CannedReplyId; label: string }) => {
    setPendingAsk(suggestion);
    const name = normalizedDraft();
    if (name) {
      joinAs(name);
    } else {
      nameInputRef.current?.focus();
    }
  };

  const send = async (text: string, suggestionId?: CannedReplyId) => {
    const content = text.trim();
    if (!content || streaming || !visitorName) return;

    setError(null);
    setInput("");

    const userMsg: UiMessage = { id: uid(), role: "user", content };
    const assistantId = uid();
    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantId, role: "assistant", content: "" },
    ]);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const canned = suggestionId
      ? getCannedReply(suggestionId, language)
      : findCannedReply(content, language);
    if (canned) {
      try {
        const delay = useMotionRef.current ? CANNED_THINK_MS : CANNED_THINK_REDUCED_MS;
        await sleep(delay, controller.signal);
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: canned } : m))
        );
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: canned } : m
          )
        );
      } finally {
        setStreaming(false);
        abortRef.current = null;
      }
      return;
    }

    const history: ChatMessage[] = [...messages, userMsg].map((m) => ({
      role: m.role,
      content: m.content,
    }));

    try {
      const response = await streamXiaocooChat(history, {
        signal: controller.signal,
        language,
        visitorName,
        deviceId: deviceIdRef.current,
      });

      if (!response.ok) {
        let code: unknown;
        try {
          const json: unknown = await response.json();
          if (json && typeof json === "object") code = (json as { code?: unknown }).code;
        } catch {
          /* HTTP status provides a localized fallback for older endpoints. */
        }
        throw new ChatRequestError(chatErrorCode(response.status, code));
      }

      let assembled = "";
      for await (const delta of readOpenAiSseStream(response)) {
        assembled += delta;
        const snapshot = assembled;
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: snapshot } : m))
        );
      }

      if (!assembled.trim()) {
        throw new ChatRequestError("UPSTREAM_ERROR");
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      const code = err instanceof ChatRequestError
        ? err.code
        : err instanceof TypeError ? "NETWORK_ERROR" : "UPSTREAM_ERROR";
      setError(code);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, content: m.content.trim() || chatErrorMessage(language, code) }
            : m
        )
      );
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  sendRef.current = send;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void send(input);
  };

  const resetChat = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    setError(null);
    setMessages([]);
    setInput("");
  };

  const changeName = () => {
    setNameDraft(visitorName ?? "");
    setVisitorName(null);
    try {
      sessionStorage.removeItem(VISITOR_NAME_KEY);
    } catch {
      /* ignore */
    }
  };

  const copyWechat = async () => {
    const ok = await copyText(CONTACT_WECHAT);
    if (!ok) return;
    setWechatCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setWechatCopied(false), 1600);
  };

  const allSuggestions = XIAOCOO_SUGGESTION_IDS.map((id, index) => ({
    id,
    label: t.xiaocoo.suggestions[index],
  })).filter((suggestion) => Boolean(suggestion.label));
  const asked = new Set(
    messages.filter((m) => m.role === "user").map((m) => m.content.trim())
  );
  const remainingSuggestions = allSuggestions.filter((s) => !asked.has(s.label.trim()));

  const contactButtons = (
    <div className="xiaocoo-contact">
      <a className="xiaocoo-contact__btn" href={`mailto:${CONTACT_EMAIL}`}>
        <Mail className="size-4" aria-hidden />
        <span>{t.xiaocoo.emailAction}</span>
      </a>
      <button
        type="button"
        className="xiaocoo-contact__btn"
        onClick={() => void copyWechat()}
        aria-label={`${t.ui.copy} ${CONTACT_WECHAT}`}
      >
        <WeChatIcon className="size-4" />
        <span>{wechatCopied ? t.ui.copied : CONTACT_WECHAT}</span>
        {wechatCopied ? (
          <Check className="size-3.5 xiaocoo-contact__icon" aria-hidden />
        ) : (
          <Copy className="size-3.5 xiaocoo-contact__icon" aria-hidden />
        )}
      </button>
    </div>
  );

  if (!visitorName) {
    return (
      <div className="xiaocoo-gate">
        <div className="xiaocoo-gate__main">
          <div className="flex items-center gap-3 mb-5">
            <XiaocooAvatar size="md" live />
            <div className="min-w-0">
              <p className="text-base font-semibold text-white">{t.xiaocoo.title}</p>
              <p className="text-xs text-foreground/60">
                {t.xiaocoo.role} · <span className="text-emerald-400/90">{t.xiaocoo.status}</span>
              </p>
            </div>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight mb-2">
            {t.xiaocoo.gateTitle}
          </h2>
          <p className="mb-6 text-[15px] leading-relaxed text-foreground/75">
            {t.xiaocoo.gateHint}
          </p>
          <form onSubmit={commitName} className="xiaocoo-gate__form">
            <label className="flex-1 min-w-0">
              <span className="sr-only">{t.xiaocoo.gateNameLabel}</span>
              <input
                ref={nameInputRef}
                type="text"
                required
                maxLength={MAX_NAME_LEN}
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder={t.xiaocoo.gateNamePlaceholder}
                aria-label={t.xiaocoo.gateNameLabel}
                className={cn(
                  "xiaocoo-field w-full h-12 rounded-xl px-4 text-[15px]",
                  "border",
                  "outline-none focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/25"
                )}
              />
            </label>
            <button
              type="submit"
              disabled={!nameDraft.trim()}
              className={cn(
                "xiaocoo-gate__submit h-12 px-6 rounded-xl font-semibold shrink-0",
                "transition-colors disabled:opacity-40 disabled:pointer-events-none"
              )}
            >
              {t.xiaocoo.gateContinue}
            </button>
          </form>
        </div>
        <div className="xiaocoo-gate__aside">
          <p className="xiaocoo-eyebrow mb-3">{t.xiaocoo.askMe}</p>
          <ul className="space-y-2">
            {allSuggestions.map((suggestion) => (
              <li key={suggestion.id}>
                <button
                  type="button"
                  className="xiaocoo-gate__sample"
                  aria-pressed={pendingAsk?.id === suggestion.id}
                  onClick={() => askFromGate(suggestion)}
                >
                  {suggestion.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  const isEmpty = messages.length === 0;

  return (
    <div ref={layoutRef} className="xiaocoo-layout">
      <aside className="xiaocoo-profile">
        <XiaocooAvatar size="lg" live />
        <div>
          <p className="text-xl font-bold tracking-tight text-white">{t.xiaocoo.title}</p>
          <p className="mt-1 text-sm text-foreground/60">{t.xiaocoo.role}</p>
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400/90">
            <span className="xiaocoo-status-dot" aria-hidden />
            {t.xiaocoo.status}
          </p>
        </div>
        <p className="text-sm leading-relaxed text-foreground/70">{t.xiaocoo.profileBio}</p>
        <div className="xiaocoo-profile__visitor">
          <span className="text-foreground/55">{t.xiaocoo.chattingAs}</span>
          <span className="font-semibold text-indigo-200 truncate">{visitorName}</span>
          <button type="button" className="xiaocoo-text-btn ml-auto" onClick={changeName}>
            {t.xiaocoo.changeName}
          </button>
        </div>
        <div>
          <p className="xiaocoo-eyebrow mb-2.5">{t.xiaocoo.contactTitle}</p>
          {contactButtons}
        </div>
      </aside>

      <section className="xiaocoo-chat" aria-label={t.xiaocoo.title}>
        <header className="xiaocoo-chat__header">
          <XiaocooAvatar size="sm" live />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white leading-tight">{t.xiaocoo.title}</p>
            <p className="text-[11px] text-foreground/55 leading-tight truncate">
              <span className="lg:hidden">
                {t.xiaocoo.chattingAs} · {visitorName}{" "}
                <button type="button" className="xiaocoo-text-btn" onClick={changeName}>
                  {t.xiaocoo.changeName}
                </button>
              </span>
              <span className="hidden lg:inline">{t.xiaocoo.role}</span>
            </p>
          </div>
          {!isEmpty && (
            <button
              type="button"
              className="xiaocoo-ghost-btn ml-auto"
              onClick={resetChat}
            >
              <RotateCcw className="size-3.5" aria-hidden />
              <span>{t.xiaocoo.newChat}</span>
            </button>
          )}
        </header>

        <div
          ref={transcriptRef}
          className="xiaocoo-chat__transcript"
          aria-live="polite"
          aria-busy={streaming || undefined}
        >
          {isEmpty ? (
            <div className="xiaocoo-empty">
              <XiaocooAvatar size="lg" />
              <p className="max-w-md text-[15px] font-medium leading-relaxed text-foreground/90 sm:text-base">
                {t.xiaocoo.welcome}
              </p>
              <p className="xiaocoo-eyebrow">{t.xiaocoo.emptyHint}</p>
              <div className="xiaocoo-empty__grid">
                {allSuggestions.map((suggestion) => (
                  <button
                    key={suggestion.id}
                    type="button"
                    disabled={streaming}
                    onClick={() => void send(suggestion.label, suggestion.id)}
                    className="xiaocoo-suggestion xiaocoo-suggestion--card"
                  >
                    {suggestion.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => {
              const motionProps = bubbleMotion(message.role, useMotion);
              const isUser = message.role === "user";
              const showThinking = !isUser && !message.content.trim() && streaming;
              return (
                <motion.div
                  key={message.id}
                  initial={motionProps.initial}
                  animate={motionProps.animate}
                  transition={motionProps.transition}
                  style={motionProps.style}
                  className={cn("xiaocoo-row", isUser ? "xiaocoo-row--user" : "xiaocoo-row--assistant")}
                >
                  {!isUser && <XiaocooAvatar size="sm" />}
                  <div
                    className={cn(
                      "xiaocoo-message",
                      isUser ? "xiaocoo-message--user" : "xiaocoo-message--assistant"
                    )}
                  >
                    {showThinking ? (
                      <span className="xiaocoo-typing" role="status" aria-label={t.xiaocoo.thinking}>
                        <span />
                        <span />
                        <span />
                      </span>
                    ) : isUser ? (
                      message.content
                    ) : (
                      renderRich(message.content)
                    )}
                  </div>
                </motion.div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {!isEmpty && remainingSuggestions.length > 0 && (
          <div className="xiaocoo-suggestions" role="group" aria-label={t.xiaocoo.suggestionsHint}>
            {remainingSuggestions.map((suggestion) => (
              <button
                key={suggestion.id}
                type="button"
                disabled={streaming}
                onClick={() => void send(suggestion.label, suggestion.id)}
                className="xiaocoo-suggestion"
              >
                {suggestion.label}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={onSubmit} className="xiaocoo-composer">
          <div className="xiaocoo-composer__box">
            <label className="flex-1 min-w-0">
              <span className="sr-only">{t.xiaocoo.placeholder}</span>
              <textarea
                ref={composerRef}
                rows={1}
                value={input}
                disabled={streaming}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229) {
                    e.preventDefault();
                    void send(input);
                  }
                }}
                placeholder={t.xiaocoo.placeholder}
                className="xiaocoo-composer__input"
              />
            </label>
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              className="xiaocoo-send"
              aria-label={t.xiaocoo.send}
            >
              {streaming ? (
                <Loader2 className="size-[18px] animate-spin" />
              ) : (
                <ArrowUp className="size-[18px]" strokeWidth={2.4} />
              )}
            </button>
          </div>
          <p className="xiaocoo-composer__hint">{t.xiaocoo.composerHint}</p>
        </form>

        {error && (
          <p className="xiaocoo-error" role="alert">
            {chatErrorMessage(language, error)}
          </p>
        )}
      </section>

      <div className="xiaocoo-contact-mobile">{contactButtons}</div>
    </div>
  );
}
