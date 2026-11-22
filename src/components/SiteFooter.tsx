"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Mail, MapPin, Phone } from "lucide-react";

import WeChatIcon from "@/components/icons/WeChatIcon";
import MetallicPaint from "@/components/ui/MetallicPaint";
import { useTranslation } from "@/locales/LanguageProvider";

export default function SiteFooter() {
  const { t, mounted } = useTranslation();
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    },
    [],
  );

  const copyToClipboard = async (value: string) => {
    let copied = false;

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.readOnly = true;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      textarea.style.pointerEvents = "none";
      document.body.appendChild(textarea);
      textarea.select();
      copied = document.execCommand("copy");
      textarea.remove();
    }

    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({
      id: Date.now(),
      message: copied ? t.ui.copied : t.ui.copyFailed,
    });
    toastTimerRef.current = setTimeout(() => setToast(null), 1800);
  };

  const contacts: Array<{
    key: string;
    value: string;
    label: string;
    icon: ReactNode;
  }> = [
    {
      key: "email",
      value: "liangshicheng303@126.com",
      label: "liangshicheng303@126.com",
      icon: <Mail className="h-4 w-4" />,
    },
    {
      key: "phone",
      value: "13867681608",
      label: "13867681608",
      icon: <Phone className="h-4 w-4" />,
    },
    {
      key: "wechat",
      value: "llqsc1122",
      label: "llqsc1122",
      icon: <WeChatIcon className="h-4 w-4" />,
    },
    {
      key: "location",
      value: t.contact.location,
      label: t.contact.location,
      icon: <MapPin className="h-4 w-4" />,
    },
  ];

  return (
    <footer
      className="site-footer"
      style={mounted ? undefined : { opacity: 0 }}
      inert={!mounted || undefined}
      aria-hidden={!mounted || undefined}
    >
      <div>
        <MetallicPaint
          imageSrc="/cooper-wordmark-mask.svg"
          fallbackText="COOPER."
          className="site-footer__brand site-footer__brand-effect"
          seed={42}
          scale={3.5}
          patternSharpness={1}
          noiseScale={0.45}
          speed={0.18}
          liquid={0.48}
          brightness={1.65}
          contrast={0.72}
          refraction={0.012}
          blur={0.012}
          chromaticSpread={1.5}
          fresnel={1}
          angle={0}
          waveAmplitude={0.7}
          distortion={0.58}
          contour={0.2}
          tintColor="#a5b4fc"
        />
        <p className="site-footer__note">{t.hero.subtitle}</p>
      </div>
      <div className="site-footer__contacts">
        {contacts.map((contact) => {
          const isWeChat = contact.key === "wechat";
          const button = (
            <button
              key={contact.key}
              type="button"
              className="site-footer__contact"
              data-contact={contact.key}
              onClick={() => copyToClipboard(contact.value)}
              aria-label={`${t.ui.copy} ${contact.label}`}
              aria-describedby={isWeChat ? "site-footer-wechat-qr" : undefined}
              title={isWeChat ? undefined : t.ui.clickToCopy}
            >
              {contact.icon}
              <span>{contact.label}</span>
            </button>
          );

          if (!isWeChat) return button;

          return (
            <div key={contact.key} className="site-footer__qr-anchor" data-contact={contact.key}>
              {button}
              <div id="site-footer-wechat-qr" className="site-footer__qr" role="tooltip">
                <p className="site-footer__qr-title">{t.ui.wechatQrTitle}</p>
                <div className="site-footer__qr-frame">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/contact/wechat-qr.png"
                    alt={t.ui.wechatQrHint}
                    width={632}
                    height={632}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <p className="site-footer__qr-hint">{t.ui.wechatQrHint}</p>
              </div>
            </div>
          );
        })}
      </div>
      {toast && (
        <div key={toast.id} className="site-footer__toast" role="status" aria-live="polite">
          <Check className="h-4 w-4" aria-hidden />
          <span>{toast.message}</span>
        </div>
      )}
    </footer>
  );
}
