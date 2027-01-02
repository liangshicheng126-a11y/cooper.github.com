"use client";

import { motion } from "framer-motion";
import { useTranslation } from "@/locales/LanguageProvider";
import { formatGalleryDate, formatGalleryLocation } from "@/locales/media";
import { ArrowLeft, Calendar, User, Layout, CheckCircle } from "lucide-react";
import ProjectLoading from "@/components/ProjectLoading";
import VideoPreviewGrid from "@/components/VideoPreviewGrid";
import ProjectMetaCards from "@/components/portfolio/ProjectMetaCards";
import type { VideoPreviewItem } from "@/components/VideoPreviewLightbox";
import Link from "next/link";
import { useMemo, useState } from "react";
import LazyInViewImage from "@/components/LazyInViewImage";
import GalleryLightbox from "@/components/GalleryLightbox";
import MasonryGallery, { MasonryItem } from "@/components/MasonryGallery";
import { displaySrc, mapDisplaySources, mapLargeSources, thumbSrc } from "@/lib/galleryImageUrl";
import GsapGalleryStagger from "@/components/motion/GsapGalleryStagger";
import PosterReveal from "@/components/motion/PosterReveal";
import PosterFlight from "@/components/portfolio/PosterFlight";
import useMotionTier from "@/hooks/useMotionTier";
import { heroMaskVariants } from "@/lib/motion";

/** Deterministic shuffle — avoids re-randomizing on each render (mobile re-render storms). */
function stableShufflePosters(items: string[]) {
  const arr = [...items];
  let seed = 2166136261;
  for (const item of arr) {
    for (let i = 0; i < item.length; i++) {
      seed ^= item.charCodeAt(i);
      seed = Math.imul(seed, 16777619);
    }
  }
  for (let i = arr.length - 1; i > 0; i--) {
    seed = Math.imul(seed ^ (seed >>> 13), 1103515245) + 12345;
    const j = Math.abs(seed) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * The plush toy artwork makes up about a quarter of the posters. Shared out evenly,
 * it never shows up several times in a row.
 */
const PLUSH_RE = /玩偶|\/exec-/;

/** Full product pages are far too long to fly past; they only appear in the unfolded list. */
const LIST_ONLY_RE = /详情长页/;

function mixPosters(items: string[]) {
  const shuffled = stableShufflePosters(items);
  const isPlush = (src: string) => PLUSH_RE.test(decodeURIComponent(src));
  const plush = shuffled.filter(isPlush);
  const mixed = shuffled.filter((src) => !isPlush(src));
  const gap = items.length / Math.max(1, plush.length);
  plush.forEach((src, order) => mixed.splice(Math.round((order + 0.5) * gap), 0, src));
  return mixed;
}

type Props = {
  id: string;
  photographyGroups?: Array<{
    year: string;
    dateLabel: string;
    location: string;
    photos: string[];
  }>;
  posters?: string[];
};

export default function ProjectDetailClient({
  id,
  photographyGroups = [],
  posters = [],
}: Props) {
  const { t, mounted, language } = useTranslation();
  const tier = useMotionTier();
  const [lightboxPhotos, setLightboxPhotos] = useState<string[] | null>(null);
  const [lightboxFallbacks, setLightboxFallbacks] = useState<string[] | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const shuffledPosters = useMemo(() => mixPosters(posters), [posters]);
  const shuffledPosterDisplay = useMemo(() => mapDisplaySources(shuffledPosters), [shuffledPosters]);
  const shuffledPosterLarge = useMemo(() => mapLargeSources(shuffledPosters), [shuffledPosters]);
  const flight = useMemo(() => {
    const flying = shuffledPosters.filter((poster) => !LIST_ONLY_RE.test(decodeURIComponent(poster)));
    return {
      images: flying.map((poster) => ({ src: thumbSrc(poster), fallbackSrc: displaySrc(poster) })),
      display: mapDisplaySources(flying),
      large: mapLargeSources(flying),
    };
  }, [shuffledPosters]);

  const projectKey = id as keyof typeof t.portfolio.projects;
  const project = t.portfolio.projects[projectKey];

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <h2 className="text-2xl font-bold mb-4">{t.media.projectNotFound}</h2>
        <Link href="/#portfolio" className="text-indigo-500 hover:underline">
          {t.portfolio.projectDetail.back}
        </Link>
      </div>
    );
  }

  const images: Record<string, string> = {
    p1: "https://images.unsplash.com/photo-1561070791-2526d30994b5?w=1200&q=80",
    p2: "https://images.unsplash.com/photo-1581291518137-473305565547?w=1200&q=80",
    p3: "https://images.unsplash.com/photo-1493863641943-9b68992a8d07?w=1200&q=80",
    p4: "https://images.unsplash.com/photo-1536240478700-b869070f9279?w=1200&q=80",
  };

  const videoByProject: Partial<Record<string, VideoPreviewItem[]>> = {
    p4: [
      {
        title: t.media.videoTitles[0],
        href: "https://www.douyin.com/video/7606366795284967670",
        mp4Url: "/videos/微信视频2026-04-28_141704_425.mp4",
        poster: "/videos/thumbnails/fear-instinct.jpg",
        fallbackHref: "https://www.douyin.com/video/7606366795284967670",
      },
      {
        title: t.media.videoTitles[1],
        href: "https://www.bilibili.com/video/BV1ys9rBREj8/",
        embedUrl: "https://player.bilibili.com/player.html?bvid=BV1ys9rBREj8&page=1&high_quality=1&autoplay=1",
        poster: "/videos/thumbnails/color-reboot-edit.jpg",
      },
      {
        title: t.media.videoTitles[2],
        href: "https://www.douyin.com/video/7674227650852395391",
        poster: "/videos/thumbnails/life-flows-with-years.jpg",
        fallbackHref: "https://www.douyin.com/video/7674227650852395391",
      },
      {
        title: t.media.videoTitles[3],
        href: "https://www.xiaohongshu.com/discovery/item/6ac72ac8000000001203ff11?source=webshare&xhsshare=pc_web&xsec_token=ABFTY1seC2YRxpEmbuIrevHZ3dmhaYmP6ztCyXYAf6n8w=&xsec_source=pc_share",
        poster: "/videos/thumbnails/miduo-launch.jpg",
        fallbackHref: "https://www.xiaohongshu.com/discovery/item/6ac72ac8000000001203ff11?source=webshare&xhsshare=pc_web&xsec_token=ABFTY1seC2YRxpEmbuIrevHZ3dmhaYmP6ztCyXYAf6n8w=&xsec_source=pc_share",
      },
      {
        title: t.media.videoTitles[4],
        href: "https://www.xiaohongshu.com/discovery/item/6a819f3d0000000027023121?source=webshare&xhsshare=pc_web&xsec_token=ABUaPwAQvOZOhnMlVvTV7qvX-Ql5QOc0hEi2j9GXVco8I=&xsec_source=pc_share",
        poster: "/videos/thumbnails/unforgettable-summer.jpg",
        fallbackHref: "https://www.xiaohongshu.com/discovery/item/6a819f3d0000000027023121?source=webshare&xhsshare=pc_web&xsec_token=ABUaPwAQvOZOhnMlVvTV7qvX-Ql5QOc0hEi2j9GXVco8I=&xsec_source=pc_share",
      },
      {
        title: t.media.videoTitles[5],
        href: "https://xhslink.com/o/An9nqYATGmn",
        poster: "/videos/thumbnails/opus-5-5.jpg",
        fallbackHref: "https://xhslink.com/o/An9nqYATGmn",
      },
      {
        title: t.media.videoTitles[6],
        href: "https://xhslink.com/o/4qCvfDgwsrR",
        poster: "/videos/thumbnails/forest-to-atom.jpg",
        fallbackHref: "https://xhslink.com/o/4qCvfDgwsrR",
      },
      {
        title: t.media.videoTitles[7],
        href: "https://xhslink.com/o/3eMyNzFVM0q",
        poster: "/videos/thumbnails/if-physics-changed.jpg",
        fallbackHref: "https://xhslink.com/o/3eMyNzFVM0q",
      },
      {
        title: t.media.videoTitles[8],
        href: "https://xhslink.com/o/A5eP2LMyyG7",
        poster: "/videos/thumbnails/pulse-68.jpg",
        fallbackHref: "https://xhslink.com/o/A5eP2LMyyG7",
      },
      {
        title: t.media.videoTitles[9],
        href: "https://xhslink.com/o/7rLL2GFNMIo",
        poster: "/videos/thumbnails/end-of-ai-echo.jpg",
        playButton: "corner",
        fallbackHref: "https://xhslink.com/o/7rLL2GFNMIo",
      },
    ],
  };
  const hasVideoPreview = Boolean(videoByProject[id]?.length);
  const hasPhotographyGallery = id === "p3" && photographyGroups.length > 0;
  const hasPosterGallery = id === "p1" && posters.length > 0;
  const photographyByYear = photographyGroups.reduce<Record<string, typeof photographyGroups>>((acc, group) => {
    if (!acc[group.year]) acc[group.year] = [];
    acc[group.year].push(group);
    return acc;
  }, {});
  const years = Object.keys(photographyByYear).sort((a, b) => {
    const aYear = /^\d{4}$/.test(a) ? Number(a) : -1;
    const bYear = /^\d{4}$/.test(b) ? Number(b) : -1;
    return bYear - aYear;
  });
  const openLightbox = (photos: string[], index: number, fallbacks?: string[]) => {
    setLightboxPhotos(photos);
    setLightboxFallbacks(fallbacks ?? null);
    setLightboxIndex(index);
  };

  const closeLightbox = () => {
    setLightboxPhotos(null);
    setLightboxFallbacks(null);
  };
  const item = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { duration: 0.4 } },
  };
  const videoResultsSection = (
    <section className="text-center max-w-3xl mx-auto">
      <h2 className="text-2xl sm:text-4xl font-bold mb-8 flex items-center justify-center space-x-2">
        <CheckCircle className="w-6 h-6 text-indigo-500" />
        <span>{t.portfolio.projectDetail.results}</span>
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 lg:gap-8">
        <div className="p-8 rounded-3xl bg-indigo-500/5 border border-indigo-500/10 transition-all hover:bg-indigo-500/10">
          <span className="text-4xl font-bold text-indigo-500 mb-2 block">4w+</span>
          <span className="text-sm text-foreground/40 font-medium">{t.portfolio.projectDetail.userEngagement}</span>
        </div>
        <div className="p-8 rounded-3xl bg-purple-500/5 border border-purple-500/10 transition-all hover:bg-purple-500/10">
          <span className="text-4xl font-bold text-purple-500 mb-2 block">50%+</span>
          <span className="text-sm text-foreground/40 font-medium">{t.portfolio.projectDetail.activeUsers}</span>
        </div>
      </div>
    </section>
  );

  const heroMask = heroMaskVariants(tier);

  if (!mounted) {
    return (
      <ProjectLoading>
        <h1 className="text-4xl font-bold tracking-tight">{project.title}</h1>
      </ProjectLoading>
    );
  }

  return (
    <div className="flex flex-col flex-1 pb-8 w-full min-w-0">
      <div className="mb-8 sm:mb-12">
        <Link
          href={`/#portfolio-project-${id}`}
          className="inline-flex min-h-11 -my-2 items-center gap-2 text-sm text-foreground/60 hover:text-indigo-500 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
          <span className="font-medium">{t.portfolio.projectDetail.back}</span>
        </Link>
      </div>

      <header className="mb-8 sm:mb-16">
        <motion.div variants={heroMask} className="overflow-hidden mb-6">
          <motion.h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-tight">
            {project.title}
          </motion.h1>
        </motion.div>
        {id !== "p4" && (
          <motion.p variants={item} className="text-lg sm:text-xl text-foreground/60 max-w-3xl leading-relaxed">
            {project.desc}
          </motion.p>
        )}
      </header>

      <ProjectMetaCards
        items={[
          { icon: User, label: t.portfolio.projectDetail.role, value: project.role },
          { icon: Calendar, label: t.portfolio.projectDetail.date, value: project.date },
          {
            icon: Layout,
            label: t.portfolio.projectDetail.category,
            value:
              id === "p1"
                ? t.portfolio.categories.graphic
                : id === "p2"
                  ? t.portfolio.categories.uiux
                  : id === "p3"
                    ? t.portfolio.categories.photography
                    : t.portfolio.categories.video,
          },
        ]}
      />

      {!hasVideoPreview && (
        <div className="aspect-[4/3] sm:aspect-video lg:aspect-[21/9] rounded-[28px] sm:rounded-[40px] overflow-hidden glass border-white/10 mb-12 sm:mb-16 w-full">
          <div
            className="w-full h-full"
            style={{
              backgroundImage: `url(${images[id] || images.p1})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          />
        </div>
      )}

      {hasPhotographyGallery && (
        <section className="gallery-section">
          <div className="flex items-center justify-between gap-4 mb-6">
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">{t.portfolio.projectDetail.photoGallery}</h2>
            <span className="text-base sm:text-lg text-foreground/55 font-medium">
              {t.portfolio.projectDetail.photoCount}{" "}
              {photographyGroups.reduce((sum, group) => sum + group.photos.length, 0)}
            </span>
          </div>
          <GsapGalleryStagger>
          <div className="space-y-12">
            {years.map((year, yearIndex) => (
              <div key={year} className="space-y-6">
                {yearIndex > 0 && (
                  <div className="year-divider" aria-hidden="true">
                    <div className="year-divider-track">
                      {[0, 1].map((copy) => (
                        <div
                          key={`${year}-copy-${copy}`}
                          className="year-divider-group"
                        >
                          {Array.from({ length: 18 }).map((_, i) => (
                            <span key={`${year}-${copy}-${i}`} className="year-divider-item">
                              <span>{year === "Unknown" ? t.media.unknown : year}</span>
                              <span>{t.portfolio.projectDetail.yearDividerDot}</span>
                            </span>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {photographyByYear[year].map((group) => (
                  <div key={`${year}-${group.dateLabel}-${group.location}`} className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4">
                      <h3 className="leading-none">
                        <span className="inline-flex flex-wrap items-center gap-2 bg-gradient-to-r from-fuchsia-500 via-indigo-500 to-cyan-500 bg-clip-text text-transparent">
                          <span className="text-4xl sm:text-5xl font-extrabold tracking-[0.08em]">{year === "Unknown" ? t.media.unknown : year}</span>
                          <span className="text-xl sm:text-2xl font-bold opacity-80">·</span>
                          <span className="text-lg sm:text-2xl font-bold tracking-[0.14em] uppercase">{formatGalleryDate(group.dateLabel, language)}</span>
                          <span className="text-xl sm:text-2xl font-bold opacity-80">·</span>
                          <span className="text-lg sm:text-2xl font-black tracking-[0.16em] uppercase">{formatGalleryLocation(group.location, language)}</span>
                        </span>
                      </h3>
                      <span className="text-xs sm:text-base uppercase tracking-widest text-foreground/55 font-semibold self-end sm:self-auto">
                        {group.photos.length} {t.portfolio.projectDetail.photosUnit}
                      </span>
                    </div>
                    <MasonryGallery
                      dense
                      items={group.photos}
                      getOriginalSrc={(photo) => photo}
                      renderItem={(photo, index) => (
                        <MasonryItem className="gallery-thumb group shadow-[0_2px_16px_rgba(15,23,42,0.08)]">
                          <LazyInViewImage
                            src={thumbSrc(photo)}
                            fallbackSrc={displaySrc(photo)}
                            alt={`${t.portfolio.projectDetail.photoAlt} ${index + 1}`}
                            variant="natural"
                            className="transition-transform duration-300 sm:group-hover:scale-[1.02]"
                            onClick={() =>
                              openLightbox(mapDisplaySources(group.photos), index, mapLargeSources(group.photos))
                            }
                          />
                        </MasonryItem>
                      )}
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
          </GsapGalleryStagger>
        </section>
      )}

      {hasPosterGallery && (
        <section className="gallery-section">
          <div className="flex items-center justify-between gap-4 mb-6">
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">{t.portfolio.projectDetail.posterGallery}</h2>
            <span className="text-base sm:text-lg text-foreground/55 font-medium">
              {t.portfolio.projectDetail.posterCount} {shuffledPosters.length}
            </span>
          </div>
          <PosterFlight
            images={flight.images}
            total={shuffledPosters.length}
            suspended={lightboxPhotos !== null}
            onSelect={(index) => openLightbox(flight.display, index, flight.large)}
          >
          <PosterReveal>
          <MasonryGallery
            dense
            items={shuffledPosters}
            getOriginalSrc={(poster) => poster}
            renderItem={(poster, index) => (
              <MasonryItem
                revealKey={poster}
                className="gallery-thumb group shadow-[0_2px_16px_rgba(15,23,42,0.08)] transition-shadow duration-300 sm:hover:shadow-[0_12px_32px_rgba(15,23,42,0.14)]"
              >
                <LazyInViewImage
                  src={thumbSrc(poster)}
                  fallbackSrc={displaySrc(poster)}
                  alt={`${t.portfolio.projectDetail.posterAlt} ${index + 1}`}
                  variant="natural"
                  className="transition-transform duration-300 sm:group-hover:scale-[1.02]"
                  onClick={() => openLightbox(shuffledPosterDisplay, index, shuffledPosterLarge)}
                  draggable={false}
                />
              </MasonryItem>
            )}
          />
          </PosterReveal>
          </PosterFlight>
        </section>
      )}

      {hasVideoPreview && (
        <>
        {id === "p4" && (
          <div className="mb-12 lg:mb-16">
            {videoResultsSection}
          </div>
        )}
        <section className="gallery-section">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h2 className="text-2xl font-bold tracking-tight sm:text-4xl">{t.portfolio.projectDetail.videoPreview}</h2>
            <span className="text-base font-medium text-foreground/55 sm:text-lg">
              {t.portfolio.projectDetail.videoCount} {videoByProject[id]!.length}
            </span>
          </div>
          <GsapGalleryStagger itemSelector=".video-preview-card">
            <VideoPreviewGrid
              videos={videoByProject[id]!}
              watchVideoLabel={t.portfolio.projectDetail.watchVideo}
              openOriginalLabel={t.portfolio.projectDetail.openOriginalVideo}
            />
          </GsapGalleryStagger>
        </section>
        </>
      )}


      {lightboxPhotos && (
        <GalleryLightbox
          photos={lightboxPhotos}
          fallbackPhotos={lightboxFallbacks ?? undefined}
          index={lightboxIndex}
          onClose={closeLightbox}
          onIndexChange={setLightboxIndex}
          backLabel={t.portfolio.projectDetail.lightboxBack}
          closeLabel={t.portfolio.projectDetail.lightboxClose}
          altPrefix={
            id === "p1"
              ? t.portfolio.projectDetail.posterAlt
              : t.portfolio.projectDetail.photoAlt
          }
          galleryLabel={
            id === "p1"
              ? t.portfolio.projectDetail.posterGallery
              : t.portfolio.projectDetail.photoGallery
          }
        />
      )}
    </div>
  );
}
