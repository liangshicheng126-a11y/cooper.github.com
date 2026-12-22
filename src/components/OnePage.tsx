"use client";

import { useLayoutEffect, useRef } from "react";

import AboutSection from "@/components/sections/AboutSection";
import ContactSection from "@/components/sections/ContactSection";
import HomeSection from "@/components/sections/HomeSection";
import PortfolioSection from "@/components/sections/PortfolioSection";
import XiaocooSection from "@/components/sections/XiaocooSection";
import { keepPlaceAfterReflow, openAtStartPosition, startSectionSpy } from "@/lib/sectionSpy";
import { useTranslation } from "@/locales/LanguageProvider";

/** The whole site in one scroll: five chapters, in the order of the top navigation. */
export default function OnePage() {
  const { t, mounted, language } = useTranslation();

  useLayoutEffect(() => startSectionSpy(), []);

  // The chapters render once the visitor's language is known; only then do positions exist.
  useLayoutEffect(() => {
    if (!mounted) return;
    return openAtStartPosition();
  }, [mounted]);

  const shownLanguage = useRef(language);
  useLayoutEffect(() => {
    if (shownLanguage.current === language) return;
    shownLanguage.current = language;
    keepPlaceAfterReflow();
  }, [language]);

  const chapters = [
    { id: "home", label: t.nav.home, content: <HomeSection /> },
    { id: "portfolio", label: t.nav.portfolio, content: <PortfolioSection /> },
    { id: "about", label: t.nav.about, content: <AboutSection /> },
    { id: "xiaocoo", label: t.nav.xiaocoo, content: <XiaocooSection /> },
    { id: "contact", label: t.nav.contactMe, content: <ContactSection /> },
  ];

  return (
    <>
      {chapters.map((chapter) => (
        <section
          key={chapter.id}
          id={chapter.id}
          className="page-section"
          aria-label={chapter.label}
          tabIndex={-1}
        >
          {chapter.content}
        </section>
      ))}
    </>
  );
}
