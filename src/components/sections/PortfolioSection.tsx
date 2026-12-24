"use client";

import { useMemo } from "react";
import { Camera, Clapperboard, Layout, Palette } from "lucide-react";

import CardDealSection, { type DealWork } from "@/components/portfolio/CardDealSection";
import StaticWorkList from "@/components/StaticWorkList";
import { useTranslation } from "@/locales/LanguageProvider";

export default function PortfolioSection() {
  const { t, mounted } = useTranslation();

  // Stable between renders: the deal re-attaches its scroll logic whenever this changes.
  const works = useMemo<DealWork[]>(
    () => [
      {
        id: "p2",
        title: t.portfolio.projects.p2.title,
        imgSrc: "https://images.unsplash.com/photo-1545235617-9465d2a55698?w=1200&q=80",
        icon: <Layout className="h-5 w-5" />,
        href: "/portfolio/p2/",
        linkLabel: t.portfolio.viewProject,
      },
      {
        id: "p1",
        title: t.portfolio.projects.p1.title,
        imgSrc: "https://images.unsplash.com/photo-1561070791-2526d30994b5?w=1200&q=80",
        icon: <Palette className="h-5 w-5" />,
        href: "/portfolio/p1/",
        linkLabel: t.portfolio.viewProject,
      },
      {
        id: "p3",
        title: t.portfolio.projects.p3.title,
        imgSrc: "https://images.unsplash.com/photo-1493863641943-9b68992a8d07?w=1200&q=80",
        icon: <Camera className="h-5 w-5" />,
        href: "/portfolio/p3/",
        linkLabel: t.portfolio.viewProject,
      },
      {
        id: "p4",
        title: t.portfolio.projects.p4.title,
        imgSrc: "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?w=1200&q=80",
        icon: <Clapperboard className="h-5 w-5" />,
        href: "/portfolio/p4/",
        linkLabel: t.portfolio.viewProject,
      },
    ],
    [t],
  );

  if (!mounted) {
    return (
      <div className="static-fallback py-12">
        <h2 className="mb-6 text-3xl font-bold tracking-tight">{t.portfolio.title}</h2>
        <StaticWorkList works={works} />
      </div>
    );
  }

  return (
    <CardDealSection
      heading={t.portfolio.title}
      description={t.portfolio.description}
      works={works}
    />
  );
}
