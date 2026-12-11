"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useIsPresent, type PanInfo } from "framer-motion";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useTranslation } from "@/locales/LanguageProvider";
import usePrefersReducedMotion from "@/hooks/usePrefersReducedMotion";
import styles from "./EducationImageGallery.module.css";

const LABELS = {
  zh: { gallery: "图片轮播", slide: "图片", previous: "上一张图片", next: "下一张图片", pause: "暂停自动播放", play: "开始自动播放" },
  en: { gallery: "Image carousel", slide: "Image", previous: "Previous image", next: "Next image", pause: "Pause slideshow", play: "Play slideshow" },
  ja: { gallery: "画像カルーセル", slide: "画像", previous: "前の画像", next: "次の画像", pause: "自動再生を停止", play: "自動再生を開始" },
  ko: { gallery: "이미지 슬라이드", slide: "이미지", previous: "이전 이미지", next: "다음 이미지", pause: "자동 재생 일시정지", play: "자동 재생 시작" },
} as const;

type GalleryProps = {
  images: readonly string[];
  label: string;
  degree: string;
  autoplayDelay?: number;
};

type SlideAnimation = { direction: number; animate: boolean };
const slideVariants = {
  enter: ({ direction, animate }: SlideAnimation) => ({ transform: `translateX(${animate ? direction * 100 : 0}%)` }),
  center: { transform: "translateX(0%)", opacity: 1 },
  exit: ({ direction, animate }: SlideAnimation) => ({
    transform: `translateX(${animate ? -direction * 100 : 0}%)`,
    opacity: animate ? 1 : 0,
    transition: { duration: animate ? 0.38 : 0, ease: [0.22, 1, 0.36, 1] },
  }),
};

function GallerySlide({ src, label, number, direction, animate }: {
  src: string; label: string; number: string; direction: number; animate: boolean;
}) {
  const present = useIsPresent();
  return (
    <motion.div
      className={styles.slide}
      role="group"
      aria-roledescription={label}
      aria-label={number}
      aria-hidden={!present}
      custom={{ direction, animate }}
      variants={slideVariants}
      initial={animate ? "enter" : false}
      animate="center"
      exit="exit"
      transition={{ duration: animate ? 0.38 : 0, ease: [0.22, 1, 0.36, 1] }}
    >
      <Image src={src} alt="" fill sizes="(min-width: 768px) 33vw, 100vw" className={styles.image} draggable={false} />
    </motion.div>
  );
}

export default function EducationImageGallery({ images, label, degree, autoplayDelay = 6000 }: GalleryProps) {
  const { language } = useTranslation();
  const labels = LABELS[language];
  const reduced = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ index: 0, direction: 1, animate: false });
  const [autoplay, setAutoplay] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const playing = autoplay && !reduced;

  const move = useCallback((direction: number, manual = true, animate = true) => {
    if (manual) setAutoplay(false);
    setView(previous => ({
      index: (previous.index + direction + images.length) % images.length,
      direction,
      animate,
    }));
  }, [images.length]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.35 });
    observer.observe(root);
    const onVisibilityChange = () => setPageVisible(!document.hidden);
    onVisibilityChange();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    // Warm the next slides only when their card enters the viewport.
    images.forEach(src => { const preload = new window.Image(); preload.src = src; });
  }, [visible, images]);

  useEffect(() => {
    if (!playing || !visible || !pageVisible || hovered || focused || images.length < 2) return;
    const timer = window.setTimeout(() => move(1, false), autoplayDelay);
    return () => window.clearTimeout(timer);
  }, [playing, visible, pageVisible, hovered, focused, view.index, images.length, autoplayDelay, move]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowRight" ? 1 : -1, true, false);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setAutoplay(false);
      setView({ index: event.key === "Home" ? 0 : images.length - 1, direction: 1, animate: false });
    }
  };

  const onDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (Math.abs(info.offset.x) > 42 || (Math.abs(info.offset.x) > 12 && Math.abs(info.velocity.x) > 350)) {
      move(info.offset.x < 0 ? 1 : -1);
    }
  };

  return (
    <div
      ref={rootRef}
      className={styles.gallery}
      role="region"
      aria-roledescription={labels.gallery}
      aria-label={label}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerEnter={event => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
      data-education-gallery
    >
      <motion.div
        className={styles.dragSurface}
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0}
        dragMomentum={false}
        onDragStart={() => setAutoplay(false)}
        onDragEnd={onDragEnd}
      >
        <AnimatePresence initial={false} custom={{ direction: view.direction, animate: view.animate && !reduced }}>
          <GallerySlide
            key={view.index}
            src={images[view.index]}
            label={labels.slide}
            number={`${view.index + 1} / ${images.length}`}
            direction={view.direction}
            animate={view.animate && !reduced}
          />
        </AnimatePresence>
      </motion.div>
      <div className={styles.wash} aria-hidden />
      <span className={styles.degree}>{degree}</span>
      <div className={styles.position} aria-live={playing ? "off" : "polite"} aria-atomic="true">
        <span className={styles.progress} aria-hidden>{images.map((src, index) => <i key={src} data-active={index === view.index} />)}</span>
        <span>{view.index + 1}<span className={styles.separator}>/</span>{images.length}</span>
      </div>
      {images.length > 1 && <>
        <button type="button" className={`${styles.control} ${styles.previous}`} onClick={() => move(-1)} aria-label={labels.previous}>
          <ChevronLeft size={20} aria-hidden />
        </button>
        <button type="button" className={`${styles.control} ${styles.next}`} onClick={() => move(1)} aria-label={labels.next}>
          <ChevronRight size={20} aria-hidden />
        </button>
        {!reduced && <button type="button" className={`${styles.control} ${styles.rotation}`} onClick={() => setAutoplay(value => !value)} aria-label={playing ? labels.pause : labels.play}>
          {playing ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}
        </button>}
      </>}
    </div>
  );
}
