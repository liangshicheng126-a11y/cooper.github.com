"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { ChevronDown, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";

import type { GalleryImage, InfiniteGalleryHandle } from "@/components/ui/3d-gallery-photography";
import usePrefersReducedMotion from "@/hooks/usePrefersReducedMotion";
import { MOTION_V2_ENABLED } from "@/lib/motion";
import { getScrollTargetFor, scrollPageTo } from "@/lib/pageScroll";
import { useTranslation } from "@/locales/LanguageProvider";
import styles from "./PosterFlight.module.css";

/** Stands in when the 3D files do not arrive: the page then shows the complete list instead. */
function GalleryMissing({ onUnavailable }: { onUnavailable?: () => void }) {
  React.useEffect(() => onUnavailable?.(), [onUnavailable]);
  return null;
}

const InfiniteGallery = dynamic(
  () =>
    import("@/components/ui/3d-gallery-photography").catch(() => ({
      default: GalleryMissing as unknown as typeof import("@/components/ui/3d-gallery-photography").default,
    })),
  { ssr: false },
);

type PosterFlightProps = {
  images: GalleryImage[];
  /** Posters in the complete list, which may hold more than the flight. */
  total: number;
  /** True while the enlarged poster covers the page. */
  suspended: boolean;
  onSelect: (index: number) => void;
  /** The complete list; folded away under the stage, or shown right away without motion or WebGL. */
  children: React.ReactNode;
};

/** The poster chapter of the graphic design page: a flight through the posters, and all of them below. */
export default function PosterFlight({ images, total, suspended, onSelect, children }: PosterFlightProps) {
  const { t } = useTranslation();
  const text = t.portfolio.projectDetail;
  const reduced = usePrefersReducedMotion();
  const [unavailable, setUnavailable] = React.useState(false);
  const [playing, setPlaying] = React.useState(true);
  const [open, setOpen] = React.useState(false);
  const galleryRef = React.useRef<InfiniteGalleryHandle>(null);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const toggleRef = React.useRef<HTMLButtonElement>(null);
  const listId = React.useId();
  const giveUp = React.useCallback(() => setUnavailable(true), []);

  if (reduced || unavailable || !MOTION_V2_ENABLED) return <>{children}</>;

  const closeList = () => {
    setOpen(false);
    toggleRef.current?.focus({ preventScroll: true });
    if (rootRef.current) scrollPageTo(getScrollTargetFor(rootRef.current));
  };

  return (
    <div ref={rootRef} className={styles.root}>
      <div className={styles.frame}>
        <InfiniteGallery
          ref={galleryRef}
          images={images}
          speed={1.2}
          autoPlay={playing}
          suspended={suspended}
          onSelect={onSelect}
          onUnavailable={giveUp}
          label={text.posterFlightLabel}
          className={styles.stage}
        >
          <p className={styles.statement} lang="en">
            <span>
              <em>I create;</em> therefore I am
            </span>
          </p>
        </InfiniteGallery>
        <div className={styles.controls}>
          <button type="button" aria-label={text.posterPrevious} onClick={() => galleryRef.current?.step(-1)}>
            <ChevronLeft aria-hidden />
          </button>
          <button
            type="button"
            aria-label={playing ? text.posterPause : text.posterPlay}
            onClick={() => setPlaying((value) => !value)}
          >
            {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
          </button>
          <button type="button" aria-label={text.posterNext} onClick={() => galleryRef.current?.step(1)}>
            <ChevronRight aria-hidden />
          </button>
        </div>
      </div>

      <div className={styles.footer}>
        <p className={styles.hint}>
          <span className={styles.hintPointer}>{text.posterFlightHint}</span>
          <span className={styles.hintTouch}>{text.posterFlightHintTouch}</span>
        </p>
        <button
          ref={toggleRef}
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? text.posterHideAll : text.posterShowAll.replace("{count}", String(total))}
          <ChevronDown aria-hidden data-open={open} />
        </button>
      </div>

      <div id={listId} hidden={!open}>
        {open && (
          <div className={styles.list}>
            {children}
            <div className={styles.listEnd}>
              <button type="button" className={styles.toggle} onClick={closeList}>
                {text.posterHideAll}
                <ChevronDown aria-hidden data-open />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
