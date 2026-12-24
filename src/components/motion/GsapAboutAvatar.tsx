"use client";

import { useMemo, useRef, useSyncExternalStore } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import useMotionTier from "@/hooks/useMotionTier";
import usePrefersReducedMotion from "@/hooks/usePrefersReducedMotion";
import { shouldUseGsap } from "@/lib/motion";
import { subscribeToMediaQuery } from "@/lib/mediaQuery";
import { cn } from "@/lib/utils";
import GsapGlassHover from "@/components/motion/GsapGlassHover";
import Stack from "@/components/ui/Stack";
import { useTranslation } from "@/locales/LanguageProvider";

const ACCENT = "#6366f1";
const MOBILE_GALLERY_QUERY = "(max-width: 767px), (hover: none) and (pointer: coarse)";

// Stack paints the final card on top. Preserve the other photos' browsing order.
const ABOUT_PHOTOS = [
  { file: "ice-climb", altIndex: 1 },
  { file: "ice-climb-action", altIndex: 2 },
  { file: "mountain-shell", altIndex: 3 },
  { file: "meadow-rest", altIndex: 4 },
  { file: "snow-journey", altIndex: 0 },
] as const;

function subscribeToGalleryViewport(onChange: () => void) {
  const query = window.matchMedia(MOBILE_GALLERY_QUERY);
  return subscribeToMediaQuery(query, onChange);
}

function isMobileGalleryViewport() {
  return window.matchMedia(MOBILE_GALLERY_QUERY).matches;
}

// Never flash or fetch the desktop-only photo before the device is resolved.
function getServerGalleryViewport() {
  return true;
}

type GsapAboutAvatarProps = {
  experienceLabel: string;
  className?: string;
};

export default function GsapAboutAvatar({
  experienceLabel,
  className,
}: GsapAboutAvatarProps) {
  const { t } = useTranslation();
  const mobileGallery = useSyncExternalStore(
    subscribeToGalleryViewport,
    isMobileGalleryViewport,
    getServerGalleryViewport,
  );
  const wrapperRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);

  const idleTweenRef = useRef<gsap.core.Tween | null>(null);
  const hoveredRef = useRef(false);

  const tier = useMotionTier();
  const reduced = usePrefersReducedMotion();
  const gsapActive = shouldUseGsap(reduced);
  const cards = useMemo(
    () => ABOUT_PHOTOS
      .filter((photo) => !mobileGallery || photo.file !== "snow-journey")
      .map((photo) => (
        <img
          key={photo.file}
          src={`/photos/about-stack/${photo.file}.webp`}
          alt={t.media.aboutPhotos[photo.altIndex]}
          loading="lazy"
          decoding="async"
        />
      )),
    [mobileGallery, t.media.aboutPhotos],
  );

  const pauseIdle = () => {
    idleTweenRef.current?.pause();
    if (badgeRef.current) gsap.set(badgeRef.current, { clearProps: "y" });
  };

  const resumeIdle = () => {
    if (hoveredRef.current) return;
    if (tier === "full" && gsapActive) idleTweenRef.current?.restart();
  };

  useGSAP(
    () => {
      const wrapper = wrapperRef.current;
      const frame = frameRef.current;
      const image = imageRef.current;
      const overlay = overlayRef.current;
      const badge = badgeRef.current;
      if (!wrapper || !frame || !image || !overlay || !badge) return;

      if (!gsapActive || tier === "minimal") {
        gsap.set(wrapper, { autoAlpha: 1, y: 0, scale: 1, clearProps: "all" });
        gsap.set(frame, { autoAlpha: 1, scale: 1 });
        gsap.set(image, { autoAlpha: 1, scale: 1 });
        gsap.set(overlay, { opacity: 0.35 });
        gsap.set(badge, { autoAlpha: 1, scale: 1, rotation: 0, y: 0 });
        return;
      }

      gsap.set(wrapper, { autoAlpha: 0, y: 18, scale: 0.96 });
      gsap.set(frame, { scale: 0.96, autoAlpha: 0 });
      gsap.set(image, { scale: 1.14, autoAlpha: 0 });
      gsap.set(overlay, { opacity: 0.35 });
      gsap.set(badge, { scale: 0, autoAlpha: 0, rotation: -18, y: 0 });

      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

      tl.to(wrapper, { autoAlpha: 1, y: 0, scale: 1, duration: 0.42 }, 0)
        .to(frame, { autoAlpha: 1, scale: 1, duration: 0.35 }, 0.06)
        .to(
          image,
          {
            autoAlpha: 1,
            scale: tier === "full" ? 1.1 : 1.06,
            duration: 0.4,
          },
          0.12
        )
        .to(
          badge,
          {
            autoAlpha: 1,
            scale: 1,
            rotation: 0,
            duration: 0.4,
            ease: "back.out(1.6)",
          },
          0.25
        );

      if (tier === "full" && !reduced) {
        tl.add(() => {
          idleTweenRef.current?.kill();
          idleTweenRef.current = gsap.to(badge, {
            y: -5,
            duration: 2.4,
            ease: "sine.inOut",
            yoyo: true,
            repeat: -1,
          });
        });
      }

      return () => {
        idleTweenRef.current?.kill();
        idleTweenRef.current = null;
      };
    },
    { scope: wrapperRef, dependencies: [tier, gsapActive, reduced] }
  );

  return (
    <div ref={wrapperRef} data-about-gallery={mobileGallery ? "mobile" : "desktop"} className="mx-auto w-[17.5rem] max-w-full aspect-[28/33] md:mx-0 md:w-full md:h-full md:aspect-[4/5] md:max-h-[36rem]">
      <GsapGlassHover
        accent={ACCENT}
        variant="avatar"
        className={cn(
          "h-full w-full rounded-2xl glass p-3 sm:p-4 border-white/10 overflow-visible",
          className
        )}
        onHoverChange={(hovered) => {
          hoveredRef.current = hovered;
          if (hovered) pauseIdle();
          else resumeIdle();
        }}
      >
        <div
          ref={frameRef}
          className="relative h-full w-full p-3 sm:p-4"
        >
          <div
            ref={imageRef}
            data-gsh-image
            className="relative h-full w-full will-change-transform"
          >
            <Stack
              key={mobileGallery ? "mobile" : "desktop"}
              cards={cards}
              randomRotation
              sensitivity={110}
              sendToBackOnClick
              pauseOnHover
              ariaLabel={t.media.photoStackLabel}
            />
          </div>
          <div
            ref={overlayRef}
            data-gsh-overlay
            className="absolute inset-3 sm:inset-4 rounded-2xl bg-indigo-500/[0.06] mix-blend-overlay pointer-events-none"
            aria-hidden
          />
        </div>

        <div
          ref={badgeRef}
          data-gsh-badge
          className="absolute -bottom-4 -left-4 md:-bottom-6 md:-left-6 z-30 w-24 h-24 md:w-36 md:h-36 rounded-full shadow-2xl border border-white/30 overflow-hidden text-center flex flex-col items-center justify-center will-change-transform pointer-events-none"
          style={{
            background:
              "radial-gradient(circle at 30% 30%, rgba(99,102,241,0.95), rgba(79,70,229,0.9) 45%, rgba(67,56,202,0.95))",
          }}
        >
          <div
            className="absolute inset-0 bg-black/40 pointer-events-none"
            aria-hidden
          />
          <span className="relative z-10 text-3xl md:text-5xl font-bold leading-none text-white tabular-nums">
            5+
          </span>
          <span className="relative z-10 mt-1 md:mt-1.5 px-2 md:px-3 text-xs leading-tight uppercase font-bold text-white/90 tracking-wider">
            {experienceLabel}
          </span>
        </div>
      </GsapGlassHover>
    </div>
  );
}
