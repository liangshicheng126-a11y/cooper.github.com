"use client";

import { motion } from "framer-motion";
import EducationImageGallery from "@/components/EducationImageGallery";
import { useTranslation } from "@/locales/LanguageProvider";
import usePrefersReducedMotion from "@/hooks/usePrefersReducedMotion";
import { cn } from "@/lib/utils";

// Conceptual learning scenes, oldest first, in the cards' 4:3 aspect ratio.
// Version the URLs so visitors immediately receive the approved images.
const STAGE_GALLERIES = [
  [
    "/photos/about-timeline/high-school.webp?v=20261211",
    "/photos/about-timeline/high-school-02.webp",
    "/photos/about-timeline/high-school-03.webp",
    "/photos/about-timeline/high-school-04.webp",
    "/photos/about-timeline/high-school-05.webp",
  ],
  [
    "/photos/about-timeline/bachelor.webp?v=20261211",
    "/photos/about-timeline/bachelor-02.webp",
    "/photos/about-timeline/bachelor-03.webp",
    "/photos/about-timeline/bachelor-04.webp",
    "/photos/about-timeline/bachelor-05.webp",
  ],
  [
    "/photos/about-timeline/master.webp?v=20261211-ui-e",
    "/photos/about-timeline/master-02.webp",
    "/photos/about-timeline/master-03.webp",
    "/photos/about-timeline/master-04.webp",
    "/photos/about-timeline/master-05.webp",
  ],
] as const;

export default function EducationTimeline() {
  const { t } = useTranslation();
  const reduced = usePrefersReducedMotion();
  const { title, subtitle, items } = t.about.education;
  const lastIndex = items.length - 1;

  return (
    <section aria-labelledby="education-title" className="mb-16 sm:mb-24">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 mb-8 sm:mb-12">
        <h2 id="education-title" className="text-2xl sm:text-4xl font-bold flex items-center gap-4">
          <span aria-hidden className="w-12 h-1 bg-indigo-500 rounded-full" />
          <span>{title}</span>
        </h2>
        <div aria-hidden className="hidden sm:block flex-1 h-px bg-gradient-to-r from-white/10 to-transparent" />
        <span className="text-foreground/40 text-sm">{subtitle}</span>
      </div>

      <ol className="relative grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-6 pl-8 md:pl-0">
        {/* The line that joins the stages: down the left on phones, across the top on wider screens. */}
        <span
          aria-hidden
          className="absolute left-[11px] top-2 bottom-2 w-px bg-gradient-to-b from-sky-400/50 via-indigo-400/50 to-purple-400/70 md:hidden"
        />
        <span
          aria-hidden
          className="hidden md:block absolute left-0 right-0 top-[11px] h-px bg-gradient-to-r from-sky-400/50 via-indigo-400/50 to-purple-400/70"
        />

        {items.map((item, index) => {
          const images = STAGE_GALLERIES[index] ?? STAGE_GALLERIES[0];
          const isLatest = index === lastIndex;

          return (
            <motion.li
              key={item.period}
              className="relative md:pt-10"
              initial={reduced ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.4, delay: reduced ? 0 : index * 0.12, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* Stage dot */}
              <span
                aria-hidden
                className={cn(
                  "absolute -left-8 top-1 md:left-0 md:top-0 flex h-6 w-6 items-center justify-center rounded-full border",
                  isLatest
                    ? "border-purple-300/70 bg-purple-500 shadow-[0_0_18px_rgba(168,85,247,0.6)]"
                    : "border-white/30 bg-background"
                )}
              >
                <span className={cn("h-2 w-2 rounded-full", isLatest ? "bg-white" : "bg-indigo-400")} />
              </span>

              <article className="glass h-full overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04]">
                <EducationImageGallery
                  images={images}
                  label={`${item.school} · ${item.degree}`}
                  degree={item.degree}
                  autoplayDelay={3000}
                  autoplayOffset={index * 1000}
                />

                <div className="p-6 sm:p-7">
                  <p className="text-sm font-semibold text-indigo-400 tabular-nums">{item.period}</p>
                  <h3 className="mt-2 text-xl font-bold leading-snug">{item.school}</h3>
                  {"major" in item && item.major ? (
                    <p className="mt-1 text-base text-foreground/75">{item.major}</p>
                  ) : null}
                  <p className="mt-3 text-sm text-foreground/45">{item.place}</p>
                </div>
              </article>
            </motion.li>
          );
        })}
      </ol>
    </section>
  );
}
