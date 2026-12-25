"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import {
  Briefcase,
  Home,
  Mail,
  Menu,
  MessageCircle,
  Phone,
  User,
  X,
} from "lucide-react";

import { useTranslation } from "@/locales/LanguageProvider";
import { isLanguage, languageOptions } from "@/locales/config";
import {
  CONTACT_EMAIL,
  CONTACT_PHONE_DISPLAY,
  CONTACT_PHONE_TEL,
  mailtoHref,
} from "@/lib/contactInfo";
import { sectionForPathname, sectionHref, type PageSectionId } from "@/lib/pageSections";
import {
  goToSection,
  handleSectionLinkClick,
  isSectionClick,
  useActiveSection,
} from "@/lib/sectionSpy";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { AnimatedGroup } from "@/components/ui/animated-group";
import usePrefersReducedMotion from "@/hooks/usePrefersReducedMotion";
import { useIntroRevealReady } from "@/components/motion/IntroPlaybackContext";
import StaggeredMenu from "@/components/ui/StaggeredMenu";

const navIconClassName = "h-4 w-4 shrink-0";

export default function SiteHeader() {
  const pathname = usePathname() ?? "/";
  const { language, setLanguage, t, mounted } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
  const reduced = usePrefersReducedMotion();
  const introRevealReady = useIntroRevealReady();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuPanelRef = useRef<HTMLDivElement>(null);
  const scrolledSection = useActiveSection();
  // On the long page the highlight follows the scroll; project pages belong to the portfolio.
  const activeSection = pathname === "/" ? scrolledSection : sectionForPathname(pathname);
  /** A chapter picked in the phone menu: scroll there once the menu has unlocked the page. */
  const pendingSectionRef = useRef<PageSectionId | null>(null);

  const navItems = [
    { id: "home", name: t.nav.home, icon: Home },
    { id: "portfolio", name: t.nav.portfolio, icon: Briefcase },
    { id: "about", name: t.nav.about, icon: User },
    { id: "xiaocoo", name: t.nav.xiaocoo, icon: MessageCircle },
    { id: "contact", name: t.nav.contactMe, icon: Mail },
  ] as const satisfies ReadonlyArray<{ id: PageSectionId; name: string; icon: typeof Home }>;
  const activeName = navItems.find((item) => item.id === activeSection)?.name ?? "";

  useEffect(() => {
    setMenuOpen(false);
    setLanguageMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  useEffect(() => {
    const pending = pendingSectionRef.current;
    if (menuOpen || !pending) return;
    pendingSectionRef.current = null;
    const frame = requestAnimationFrame(() => goToSection(pending, { focus: true }));
    return () => cancelAnimationFrame(frame);
  }, [menuOpen]);

  const pickFromMenu = (event: MouseEvent<HTMLAnchorElement>, id: PageSectionId) => {
    if (!isSectionClick(event, id)) return;
    event.preventDefault();
    pendingSectionRef.current = id;
    setMenuOpen(false);
  };

  // Phone menu behaves as a dialog: focus moves into it, Tab stays inside it
  // (together with the close button), and Esc closes it and returns focus to the button.
  useEffect(() => {
    if (!menuOpen) return;
    const frame = requestAnimationFrame(() => {
      menuPanelRef.current?.querySelector<HTMLElement>("a[href], button")?.focus();
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
        menuButtonRef.current?.focus();
        return;
      }
      if (event.key !== "Tab") return;
      const panel = menuPanelRef.current;
      const toggle = menuButtonRef.current;
      if (!panel || !toggle) return;
      const items = [
        toggle,
        ...Array.from(panel.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")),
      ];
      const index = items.indexOf(document.activeElement as HTMLElement);
      const next = event.shiftKey
        ? items[(index - 1 + items.length) % items.length]
        : items[(index + 1) % items.length];
      event.preventDefault();
      next.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const changeLanguageMenuOpen = useCallback((open: boolean) => {
    setLanguageMenuOpen(open);
    if (open) setMenuOpen(false);
  }, []);

  return (
    <motion.header
      className="site-header"
      inert={!mounted || undefined}
      aria-hidden={!mounted || undefined}
      initial={false}
      animate={
        mounted && introRevealReady
          ? { opacity: 1, y: 0, filter: "blur(0px)" }
          : { opacity: 0, y: -12, filter: "blur(8px)" }
      }
      transition={
        reduced
          ? { duration: 0 }
          : { duration: 0.4, ease: [0.16, 1, 0.3, 1] }
      }
    >
      <div className="site-header__inner">
        <Link
          href="/"
          className="site-wordmark"
          aria-label={`COOPER. · ${t.nav.home}`}
          onClick={(event) => handleSectionLinkClick(event, "home")}
        >
          <span className="site-wordmark__dot" aria-hidden />
          <span>COOPER.</span>
        </Link>

        <AnimatedGroup
          preset="blur-slide"
          className="hidden lg:block"
          variants={{
            container: {
              hidden: { opacity: 0 },
              visible: {
                opacity: 1,
                transition: { delayChildren: 0.16 },
              },
            },
            item: {
              hidden: { opacity: 0, filter: "blur(8px)", y: -8 },
              visible: {
                opacity: 1,
                filter: "blur(0px)",
                y: 0,
                transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] },
              },
            },
          }}
        >
          <LayoutGroup id="site-primary-navigation">
            <nav className="site-nav flex" aria-label={t.ui.navigation}>
              {navItems.map((item) => {
                const active = item.id === activeSection;
                return (
                  <Link
                    key={item.id}
                    href={sectionHref(item.id)}
                    className={cn("site-nav__link", active && "is-active")}
                    aria-current={active ? "location" : undefined}
                    onClick={(event) => handleSectionLinkClick(event, item.id)}
                  >
                    {active && (
                      <motion.span
                        layoutId="site-nav-active-route"
                        className="site-nav__active-surface"
                        transition={
                          reduced
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 420, damping: 38, mass: 0.72 }
                        }
                        aria-hidden
                      >
                        <span className="site-nav__active-underline" />
                      </motion.span>
                    )}
                    <span className="site-nav__label">{item.name}</span>
                  </Link>
                );
              })}
            </nav>
          </LayoutGroup>
        </AnimatedGroup>

        <div className="site-header__controls flex items-center gap-4">
          <StaggeredMenu
            items={languageOptions}
            value={language}
            open={languageMenuOpen}
            title={t.ui.language}
            closeLabel={t.ui.closeLanguage}
            onOpenChange={changeLanguageMenuOpen}
            onSelect={(value) => { if (isLanguage(value)) setLanguage(value); }}
          />
          <Button
            ref={menuButtonRef}
            type="button"
            variant="outline"
            onClick={() => {
              setLanguageMenuOpen(false);
              setMenuOpen((value) => !value);
            }}
            className="site-menu-button lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="site-mobile-menu"
            aria-label={`${menuOpen ? t.ui.closeMenu : t.ui.openMenu} · ${activeName}`}
          >
            {/* Every name shares one cell, so the button keeps its width while the current one changes. */}
            <span className="site-menu-button__names" aria-hidden>
              {navItems.map((item) => (
                <span
                  key={item.id}
                  className="site-menu-button__name"
                  data-active={item.id === activeSection}
                >
                  {item.name}
                </span>
              ))}
            </span>
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            id="site-mobile-menu"
            className="site-mobile-menu lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <button
              type="button"
              className="absolute inset-0 cursor-default bg-black/70 backdrop-blur-md"
              onClick={() => setMenuOpen(false)}
              aria-label={t.ui.closeMenu}
            />
            <motion.div
              ref={menuPanelRef}
              role="dialog"
              aria-modal="true"
              aria-label={t.ui.navigation}
              className="site-mobile-menu__panel"
              initial={{ opacity: 0, y: -12, filter: "blur(8px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -8, filter: "blur(6px)" }}
              transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
            >
              <nav className="grid gap-2" aria-label={t.ui.mobileNavigation}>
                {navItems.map((item) => {
                  const active = item.id === activeSection;
                  return (
                    <Link
                      key={item.id}
                      href={sectionHref(item.id)}
                      className={cn("site-mobile-menu__link", active && "is-active")}
                      aria-current={active ? "location" : undefined}
                      onClick={(event) => pickFromMenu(event, item.id)}
                    >
                      <item.icon className={navIconClassName} />
                      <span>{item.name}</span>
                    </Link>
                  );
                })}
              </nav>

              <div className="mt-4 grid gap-2 border-t border-white/10 pt-4 text-sm text-zinc-400">
                <a className="site-mobile-menu__contact" href={mailtoHref()}>
                  <Mail className={navIconClassName} />
                  <span className="truncate">{CONTACT_EMAIL}</span>
                </a>
                <a className="site-mobile-menu__contact" href={`tel:${CONTACT_PHONE_TEL}`}>
                  <Phone className={navIconClassName} />
                  <span>{CONTACT_PHONE_DISPLAY}</span>
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
