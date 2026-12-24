"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { ArrowLeft, Calendar, Layout, User } from "lucide-react";
import { useTranslation } from "@/locales/LanguageProvider";
import useMotionTier from "@/hooks/useMotionTier";
import { heroMaskVariants } from "@/lib/motion";
import { sectionHref } from "@/lib/pageSections";
import ProjectLoading from "@/components/ProjectLoading";
import ProjectMetaCards from "@/components/portfolio/ProjectMetaCards";
import StaticWorkList from "@/components/StaticWorkList";
import TumbleDeck, { PhoneCover, ScreenCover, type DeckWork } from "@/components/portfolio/TumbleDeck";

const COVERS = "/photos/portfolio/p2/covers/deck";

export default function P2HubClient() {
  const { t, language, mounted } = useTranslation();
  const tier = useMotionTier();
  const project = t.portfolio.projects.p2;
  const sub = t.portfolio.projectDetail.p2Subprojects;

  const item = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { duration: 0.4 } },
  };
  const heroMask = heroMaskVariants(tier);

  // Website covers are the real home page in the visitor's language where the site has it.
  const works = useMemo<DeckWork[]>(
    () => [
      {
        id: "daegu-aquarium",
        ...sub.daeguAquarium,
        href: "/portfolio/p2/daegu-aquarium/",
        linkLabel: sub.viewDetail,
        cover: <ScreenCover src={`${COVERS}/daegu-aquarium${language === "zh" ? "-zh" : ""}.webp`} />,
      },
      {
        id: "smart-glasses",
        ...sub.smartGlasses,
        href: "/portfolio/p2/smart-glasses/",
        linkLabel: sub.viewDetail,
        cover: (
          <PhoneCover
            logo={`${COVERS}/cj-smart-glass-logo.svg`}
            logoWidth={34}
            stripLogo={`${COVERS}/cj-smart-glass-logo-line.svg`}
            kind="App"
            text={sub.smartGlasses.coverText}
            phones={`${COVERS}/smart-glasses-phones.webp`}
            color="#dde2e7"
            glow="#eef1f4"
          />
        ),
      },
      {
        id: "seoul-dolsot",
        ...sub.seoulDolsot,
        href: "https://seoul-dolsot.pages.dev/",
        external: true,
        linkLabel: sub.visitSite,
        cover: <ScreenCover src={`${COVERS}/seoul-dolsot-${language === "ja" ? "en" : language}.webp`} />,
      },
      {
        id: "hangzhou-box",
        ...sub.hangzhouBox,
        href: "https://hz-box.pages.dev/",
        external: true,
        linkLabel: sub.visitSite,
        cover: (
          <PhoneCover
            logo={`${COVERS}/hangzhou-box-logo.svg`}
            logoWidth={29}
            stripLogo={`${COVERS}/hangzhou-box-logo-line.svg`}
            kind="3D Web"
            text={sub.hangzhouBox.coverText}
            phones={`${COVERS}/hangzhou-box-phones.webp`}
            color="#8fd0cb"
            glow="#aee0db"
          />
        ),
      },
      {
        id: "seoul-smash-diner",
        ...sub.seoulSmashDiner,
        // The same live site as burger-azure-rho.vercel.app, at an address mainland China can reach (branch "burger").
        href: "https://burger.cooper-github-com.pages.dev/",
        external: true,
        linkLabel: sub.visitSite,
        cover: <ScreenCover src={`${COVERS}/seoul-smash-diner-${language === "ja" ? "en" : language}.webp`} />,
      },
      {
        id: "niuniu",
        ...sub.niuniu,
        // The copy on this domain: from mainland China it opens far more often than cooper1122.ccwu.cc.
        href: "https://cooperliang.top/niuniu/",
        external: true,
        linkLabel: sub.openDemo,
        cover: (
          <PhoneCover
            logo={`${COVERS}/niugo-logo.svg`}
            logoWidth={35}
            stripLogo={`${COVERS}/niugo-logo.svg`}
            kind="Mini Program"
            text={sub.niuniu.coverText}
            phones={`${COVERS}/niuniu-phones.webp`}
            color="#cef333"
            glow="#dcf968"
          />
        ),
      },
      {
        id: "aurora",
        ...sub.aurora,
        href: "https://cooperliang.top/aurora/",
        external: true,
        linkLabel: sub.openDemo,
        cover: <ScreenCover src={`${COVERS}/aurora.webp`} />,
      },
    ],
    [sub, language],
  );

  if (!mounted) {
    return (
      <ProjectLoading>
        <h1 className="mb-8 text-4xl font-bold tracking-tight">{project.title}</h1>
        <StaticWorkList works={works} />
      </ProjectLoading>
    );
  }

  return (
    <div className="flex flex-col flex-1 pb-8 w-full min-w-0">
      <div className="mb-8 sm:mb-12">
        <Link
          href="/#portfolio-project-p2"
          className="inline-flex min-h-11 -my-2.5 items-center gap-2 text-sm text-foreground/60 hover:text-indigo-500 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
          <span className="font-medium">{t.portfolio.projectDetail.back}</span>
        </Link>
      </div>

      <header className="mb-10 sm:mb-16">
        <motion.div variants={heroMask} className="overflow-hidden mb-6">
          <motion.h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-tight">
            {project.title}
          </motion.h1>
        </motion.div>
        <motion.p
          variants={item}
          className="text-lg sm:text-xl text-foreground/60 max-w-3xl leading-relaxed"
        >
          {project.desc}
        </motion.p>
      </header>

      <ProjectMetaCards
        items={[
          { icon: User, label: t.portfolio.projectDetail.role, value: project.role },
          { icon: Calendar, label: t.portfolio.projectDetail.date, value: project.date },
          { icon: Layout, label: t.portfolio.projectDetail.category, value: t.portfolio.categories.uiux },
        ]}
      />

      <TumbleDeck
        heading={sub.sectionTitle}
        works={works}
        end={{ ...sub.deckEnd, href: sectionHref("contact"), linkLabel: t.nav.contactMe }}
        labels={{ previous: sub.previousWork, next: sub.nextWork, list: sub.allWorks }}
      />
    </div>
  );
}
