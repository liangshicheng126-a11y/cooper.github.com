"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import Image from "next/image";
import { animate, motion, useMotionValue, type AnimationPlaybackControls, type PanInfo } from "framer-motion";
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
  /** Extra wait before this card's first automatic move, to stagger cards. */
  autoplayOffset?: number;
};

const EASE = [0.22, 1, 0.36, 1] as const;
const SLIDE_SECONDS = 0.45;

export default function EducationImageGallery({ images, label, degree, autoplayDelay = 3000, autoplayOffset = 0 }: GalleryProps) {
  const { language } = useTranslation();
  const labels = LABELS[language];
  const reduced = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const slideAnimation = useRef<AnimationPlaybackControls | null>(null);
  const animationToken = useRef(0);
  const [index, setIndex] = useState(0);
  const hasMoved = useRef(false);
  const [width, setWidth] = useState(0);
  const [autoplay, setAutoplay] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [sliding, setSliding] = useState(false);
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const count = images.length;
  const playing = autoplay && !reduced;
  const wrap = useCallback((value: number) => (value + count) % count, [count]);

  // Changing the index and putting the track back at 0 shows the same picture,
  // because the neighbour that was slid in becomes the centre slide.
  const commit = useCallback((direction: number) => {
    hasMoved.current = true;
    setIndex(previous => wrap(previous + direction));
    x.set(0);
  }, [wrap, x]);

  const stopSlide = useCallback(() => {
    animationToken.current += 1;
    slideAnimation.current?.stop();
    slideAnimation.current = null;
    setSliding(false);
  }, []);

  const slideTo = useCallback((direction: number, instant = false) => {
    const distance = rootRef.current?.offsetWidth ?? width;
    if (count < 2) return;
    stopSlide();
    if (direction === 0 || instant || reduced || !distance) {
      if (direction !== 0) commit(direction);
      else x.set(0);
      return;
    }
    const token = animationToken.current;
    setSliding(true);
    slideAnimation.current = animate(x, -direction * distance, { duration: SLIDE_SECONDS, ease: EASE });
    slideAnimation.current.then(() => {
      if (token !== animationToken.current) return;
      slideAnimation.current = null;
      setSliding(false);
      commit(direction);
    });
  }, [commit, count, reduced, stopSlide, width, x]);

  const snapBack = useCallback(() => {
    stopSlide();
    const token = animationToken.current;
    setSliding(true);
    slideAnimation.current = animate(x, 0, reduced ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 40 });
    slideAnimation.current.then(() => {
      if (token !== animationToken.current) return;
      slideAnimation.current = null;
      setSliding(false);
    });
  }, [reduced, stopSlide, x]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.35 });
    observer.observe(root);
    const resize = new ResizeObserver(() => setWidth(root.offsetWidth));
    resize.observe(root);
    setWidth(root.offsetWidth);
    const onVisibilityChange = () => setPageVisible(!document.hidden);
    onVisibilityChange();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      observer.disconnect();
      resize.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => () => slideAnimation.current?.stop(), []);

  useEffect(() => {
    if (!visible) return;
    // Warm the next slides only when their card enters the viewport.
    images.forEach(src => { const preload = new window.Image(); preload.src = src; });
  }, [visible, images]);

  // Every change of picture (automatic or by hand) restarts the countdown,
  // so the next automatic move always comes a full interval later.
  useEffect(() => {
    if (!playing || !visible || !pageVisible || dragging || sliding || keyboardFocus || count < 2) return;
    // The countdown starts after a slide lands, so subtract the slide itself
    // to keep one move every `autoplayDelay` ms.
    // Until a card has moved once, it waits its offset too, so the cards
    // take turns instead of all changing at the same moment.
    const offset = hasMoved.current ? 0 : autoplayOffset;
    const timer = window.setTimeout(() => slideTo(1), Math.max(autoplayDelay - SLIDE_SECONDS * 1000, 1000) + offset);
    return () => window.clearTimeout(timer);
  }, [autoplayOffset, playing, visible, pageVisible, dragging, sliding, keyboardFocus, index, count, autoplayDelay, slideTo]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      slideTo(event.key === "ArrowRight" ? 1 : -1, true);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      stopSlide();
      x.set(0);
      hasMoved.current = true;
      setIndex(event.key === "Home" ? 0 : count - 1);
    }
  };

  const onDragStart = () => {
    // Grabbing a picture mid-slide catches it where it is.
    stopSlide();
    setDragging(true);
  };

  const onDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    setDragging(false);
    const distance = rootRef.current?.offsetWidth ?? width;
    const offset = x.get();
    const fast = Math.abs(offset) > 12 && Math.abs(info.velocity.x) > 350 && Math.sign(info.velocity.x) === Math.sign(offset);
    if (distance && (Math.abs(offset) > distance * 0.18 || fast)) slideTo(offset < 0 ? 1 : -1);
    else snapBack();
  };

  const slides = count < 2 ? [0] : [-1, 0, 1];

  return (
    <div
      ref={rootRef}
      className={styles.gallery}
      role="region"
      aria-roledescription={labels.gallery}
      aria-label={label}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onFocusCapture={event => { if (event.target.matches(":focus-visible")) setKeyboardFocus(true); }}
      onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setKeyboardFocus(false); }}
      data-education-gallery
    >
      <motion.div
        className={styles.dragSurface}
        style={{ x }}
        drag={count > 1 ? "x" : false}
        dragConstraints={width ? { left: -width, right: width } : undefined}
        dragElastic={0.08}
        dragMomentum={false}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      >
        {slides.map(offset => {
          const imageIndex = wrap(index + offset);
          return (
            <div
              key={count < 3 ? `${imageIndex}-${offset}` : imageIndex}
              className={styles.slide}
              style={{ transform: `translateX(${offset * 100}%)` }}
              role={offset === 0 ? "group" : undefined}
              aria-roledescription={offset === 0 ? labels.slide : undefined}
              aria-label={offset === 0 ? `${imageIndex + 1} / ${count}` : undefined}
              aria-hidden={offset !== 0}
            >
              <Image
                src={images[imageIndex]}
                alt=""
                fill
                sizes="(min-width: 768px) 33vw, 100vw"
                className={styles.image}
                loading={visible ? "eager" : "lazy"}
                draggable={false}
              />
            </div>
          );
        })}
      </motion.div>
      <div className={styles.wash} aria-hidden />
      <span className={styles.degree}>{degree}</span>
      <div className={styles.position} aria-live={playing ? "off" : "polite"} aria-atomic="true">
        <span className={styles.progress} aria-hidden>{images.map((src, i) => <i key={src} data-active={i === index} />)}</span>
        <span>{index + 1}<span className={styles.separator}>/</span>{count}</span>
      </div>
      {count > 1 && <>
        <button type="button" className={`${styles.control} ${styles.previous}`} onClick={() => slideTo(-1)} aria-label={labels.previous}>
          <ChevronLeft size={20} aria-hidden />
        </button>
        <button type="button" className={`${styles.control} ${styles.next}`} onClick={() => slideTo(1)} aria-label={labels.next}>
          <ChevronRight size={20} aria-hidden />
        </button>
        {!reduced && <button type="button" className={`${styles.control} ${styles.rotation}`} onClick={() => setAutoplay(value => !value)} aria-label={playing ? labels.pause : labels.play}>
          {playing ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}
        </button>}
      </>}
    </div>
  );
}
