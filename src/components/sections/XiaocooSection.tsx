"use client";

import { useTranslation } from "@/locales/LanguageProvider";
import GsapScrollReveal from "@/components/motion/GsapScrollReveal";
import XiaocooChat from "@/components/xiaocoo/XiaocooChat";

export default function XiaocooSection() {
  const { t, mounted } = useTranslation();

  if (!mounted) return null;

  return (
    <div className="xiaocoo-page flex flex-col w-full min-w-0">
      <GsapScrollReveal as="div" className="screening-page-intro">
        <header>
          <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-4">
            {t.xiaocoo.title}
          </h2>
          <p className="max-w-3xl text-lg leading-relaxed text-foreground/80 sm:text-xl">
            {t.xiaocoo.subtitle}
          </p>
        </header>
      </GsapScrollReveal>

      <XiaocooChat />
    </div>
  );
}
