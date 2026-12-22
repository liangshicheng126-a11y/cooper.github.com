"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Mail, Send } from "lucide-react";

import WeChatIcon from "@/components/icons/WeChatIcon";
import GsapScrollReveal from "@/components/motion/GsapScrollReveal";
import { copyText } from "@/lib/clipboard";
import {
  CONTACT_EMAIL,
  CONTACT_WECHAT_ID,
  CONTACT_WECHAT_QR,
  mailtoHref,
} from "@/lib/contactInfo";
import { useTranslation } from "@/locales/LanguageProvider";

type CopyTarget = "email" | "wechat";

const cardClass =
  "glass rounded-[32px] border-white/15 p-6 sm:p-8 flex flex-col gap-6 min-w-0";
const iconBoxClass =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-indigo-300";
const actionBase =
  "inline-flex h-12 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300";
const primaryAction = `${actionBase} bg-[#f4f4f5] text-[#09090b] hover:bg-[#d4d4d8]`;
const secondaryAction = `${actionBase} border border-white/15 bg-white/5 text-white hover:bg-white/10`;

export default function ContactSection() {
  const { t, mounted } = useTranslation();
  const [copied, setCopied] = useState<{ target: CopyTarget; ok: boolean } | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    },
    [],
  );

  if (!mounted) return null;

  const copy = async (target: CopyTarget, value: string) => {
    const ok = await copyText(value);
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    setCopied({ target, ok });
    resetTimerRef.current = setTimeout(() => setCopied(null), 1800);
  };

  const copyLabel = (target: CopyTarget, idleLabel: string) => {
    if (copied?.target !== target) return idleLabel;
    return copied.ok ? t.ui.copied : t.ui.copyFailed;
  };

  const copyIcon = (target: CopyTarget) =>
    copied?.target === target && copied.ok ? (
      <Check className="h-4 w-4" aria-hidden />
    ) : (
      <Copy className="h-4 w-4" aria-hidden />
    );

  return (
    <div className="flex flex-col w-full min-w-0">
      <GsapScrollReveal as="div" className="mb-12">
        <header>
          <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-6">
            {t.contact.pageTitle}
          </h2>
          <p className="text-lg sm:text-xl text-foreground/60 leading-relaxed max-w-3xl">
            {t.contact.pageSubtitle}
          </p>
        </header>
      </GsapScrollReveal>

      <GsapScrollReveal as="div">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {/* Email: opens the visitor's mail app; copying covers computers without one. */}
          <article className={cardClass}>
            <div className="flex items-center gap-3">
              <span className={iconBoxClass} aria-hidden>
                <Mail className="h-5 w-5" />
              </span>
              <h3 className="text-sm font-semibold">{t.contact.emailTitle}</h3>
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-base sm:text-xl font-semibold tracking-tight break-all">
                {CONTACT_EMAIL}
              </p>
              <p className="text-sm leading-relaxed text-foreground/60">{t.contact.emailHint}</p>
            </div>
            <div className="mt-auto flex flex-col sm:flex-row gap-3">
              <a className={primaryAction} href={mailtoHref(t.contact.emailSubject)}>
                <Send className="h-4 w-4" aria-hidden />
                <span>{t.contact.writeEmail}</span>
              </a>
              <button
                type="button"
                className={secondaryAction}
                onClick={() => copy("email", CONTACT_EMAIL)}
              >
                {copyIcon("email")}
                <span>{copyLabel("email", t.contact.copyEmail)}</span>
              </button>
            </div>
          </article>

          {/* WeChat: the QR code is shown directly, so phones need no hover.
              Computers: text and button on the left, the QR code on the right. */}
          <article className={`${cardClass} lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[auto_auto_1fr]`}>
            <div className="flex items-center gap-3">
              <span className={iconBoxClass} aria-hidden>
                <WeChatIcon className="h-5 w-5" />
              </span>
              <h3 className="text-sm font-semibold">{t.contact.wechatTitle}</h3>
            </div>
            <div className="flex flex-col gap-6 sm:flex-row-reverse sm:items-center sm:justify-between lg:contents">
              <div className="mx-auto w-40 shrink-0 rounded-2xl bg-white p-2 sm:mx-0 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:self-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={CONTACT_WECHAT_QR}
                  alt={t.ui.wechatQrHint}
                  width={632}
                  height={632}
                  loading="lazy"
                  decoding="async"
                  className="block h-auto w-full"
                />
              </div>
              <div className="flex min-w-0 flex-col gap-2 lg:col-start-1 lg:row-start-2">
                <p className="text-base sm:text-xl font-semibold tracking-tight break-all">
                  {CONTACT_WECHAT_ID}
                </p>
                <p className="text-sm leading-relaxed text-foreground/60">{t.contact.wechatHint}</p>
              </div>
            </div>
            <div className="mt-auto flex flex-col sm:flex-row gap-3 lg:col-start-1 lg:row-start-3">
              <button
                type="button"
                className={primaryAction}
                onClick={() => copy("wechat", CONTACT_WECHAT_ID)}
              >
                {copyIcon("wechat")}
                <span>{copyLabel("wechat", t.contact.copyWechat)}</span>
              </button>
            </div>
          </article>
        </div>
      </GsapScrollReveal>

      <p className="sr-only" role="status" aria-live="polite">
        {copied ? (copied.ok ? t.ui.copied : t.ui.copyFailed) : ""}
      </p>
    </div>
  );
}
