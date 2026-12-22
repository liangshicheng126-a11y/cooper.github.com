"use client";

import { useEffect, useRef } from "react";

import styles from "./FooterWordmark.module.css";

const GLYPHS = "+*=#%-:.";
const STRAY = "01[]{}<>?=@*.|";
const SPLIT = 0.52;
const BLEND = 0.36;
const FADE_END = 0.72;
const INTRO_MS = 2600;

type Particle = {
  x: number;
  y: number;
  top: boolean;
  glyph: string;
  offsetX: number;
  offsetY: number;
  reveal: number;
};

type Spark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  glyph: string;
  life: number;
};

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const randomGlyph = (alphabet: string) => alphabet[Math.floor(Math.random() * alphabet.length)];

export default function FooterWordmark({ text, className }: { text: string; className: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const solid = document.createElement("canvas");
    const work = document.createElement("canvas");
    const solidCtx = solid.getContext("2d");
    const workCtx = work.getContext("2d");
    const mask = document.createElement("canvas");
    const maskCtx = mask.getContext("2d", { willReadFrequently: true });
    if (!root || !canvas || !ctx || !solidCtx || !workCtx || !maskCtx) return;

    const fontFamily = getComputedStyle(root).fontFamily;
    const font = (size: number) => `600 ${size}px ${fontFamily}`;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    let width = 0;
    let height = 0;
    let cell = 5;
    let particles: Particle[] = [];
    let dust: { x: number; y: number; glyph: string; phase: number }[] = [];
    let sparks: Spark[] = [];
    let ready = false;
    let disposed = false;
    let visible = false;
    let frameId = 0;
    let introStart: number | null = null;
    let reduced = motion.matches;
    const pointer = { x: 0, y: 0, smoothX: 0, smoothY: 0, on: false, strength: 0 };

    // Sample the actual letters into a grid, and cache the solid-to-glyph fade.
    function build() {
      const rect = root!.getBoundingClientRect();
      width = Math.round(rect.width);
      height = Math.round(rect.height);
      if (width < 2 || height < 2) {
        ready = false;
        delete root!.dataset.ready;
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pixelWidth = Math.round(width * dpr);
      const pixelHeight = Math.round(height * dpr);
      for (const layer of [canvas!, solid, work]) {
        layer.width = pixelWidth;
        layer.height = pixelHeight;
      }
      for (const layerCtx of [ctx!, solidCtx!, workCtx!]) {
        layerCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      mask.width = width;
      mask.height = height;
      cell = Math.max(4, Math.round(width / 170));
      let size = height * 1.5;
      maskCtx!.font = font(size);
      size *= Math.min(1, (width * 0.96) / Math.max(1, maskCtx!.measureText(text).width));
      maskCtx!.font = font(size);
      const metrics = maskCtx!.measureText(text);
      const ascent = metrics.actualBoundingBoxAscent || size * 0.72;
      const baseline = Math.min(height * 0.9, Math.max(ascent + height * 0.12, (height + ascent) * 0.54));
      const left = Math.max(0, (width - metrics.width) * 0.5);

      maskCtx!.fillText(text, left, baseline);
      const data = maskCtx!.getImageData(0, 0, width, height).data;
      particles = [];
      for (let y = 0; y < height; y += cell) {
        for (let x = 0; x < width; x += cell * 0.62) {
          const alpha = data[(Math.floor(y) * width + Math.floor(x)) * 4 + 3];
          if (alpha > 110) {
            particles.push({
              x, y, top: y + cell * 0.5 < height * BLEND,
              glyph: randomGlyph(GLYPHS), offsetX: 0, offsetY: 0,
              reveal: (x / width) * 0.55 + Math.random() * 0.2,
            });
          }
        }
      }

      const gradient = solidCtx!.createLinearGradient(0, height * 0.1, 0, height * FADE_END);
      gradient.addColorStop(0, "#f4f7ff");
      gradient.addColorStop(0.35, "#dde6ff");
      gradient.addColorStop(0.5, "rgba(186,204,245,.78)");
      gradient.addColorStop(0.65, "rgba(150,172,232,.45)");
      gradient.addColorStop(0.8, "rgba(112,136,212,.18)");
      gradient.addColorStop(0.92, "rgba(90,112,196,.05)");
      gradient.addColorStop(1, "rgba(74,93,184,0)");
      solidCtx!.font = font(size);
      solidCtx!.fillStyle = gradient;
      solidCtx!.fillText(text, left, baseline);

      dust = Array.from({ length: Math.round(width / 40) }, () => ({
        x: width * (0.3 + Math.random() * 0.35),
        y: height * (0.05 + Math.random() * 0.5),
        glyph: randomGlyph(STRAY),
        phase: Math.random() * Math.PI * 2,
      }));
      sparks = [];
      ready = true;
    }

    function draw(now: number) {
      if (!ready || disposed) return;
      if (introStart === null) introStart = now;
      const time = reduced ? INTRO_MS : now - introStart;
      const progress = clamp01(time / INTRO_MS);
      const wipeProgress = 1 - Math.pow(1 - clamp01((progress - 0.3) / 0.7), 3);
      const front = -width * 0.15 + wipeProgress * width * 1.35;
      const fadeWidth = width * 0.12;
      pointer.smoothX += (pointer.x - pointer.smoothX) * 0.22;
      pointer.smoothY += (pointer.y - pointer.smoothY) * 0.22;
      pointer.strength += ((pointer.on && progress >= 1 && !reduced ? 1 : 0) - pointer.strength) * 0.08;
      const radius = Math.max(42, width * 0.14) * (0.4 + 0.6 * pointer.strength);
      const hovering = pointer.strength > 0.01;

      ctx!.clearRect(0, 0, width, height);
      if (progress > 0) {
        workCtx!.clearRect(0, 0, width, height);
        workCtx!.drawImage(solid, 0, 0, width, height);
        if (wipeProgress < 1) {
          workCtx!.globalCompositeOperation = "destination-in";
          const wipe = workCtx!.createLinearGradient(front - fadeWidth, 0, front, 0);
          wipe.addColorStop(0, "#000");
          wipe.addColorStop(1, "rgba(0,0,0,0)");
          workCtx!.fillStyle = wipe;
          workCtx!.fillRect(0, 0, width, height);
        }
        if (hovering) {
          workCtx!.globalCompositeOperation = "destination-out";
          const hole = workCtx!.createRadialGradient(
            pointer.smoothX, pointer.smoothY, 0, pointer.smoothX, pointer.smoothY, radius,
          );
          for (let i = 0; i <= 12; i++) {
            const fraction = 1 - i / 12;
            const ease = fraction * fraction * (3 - 2 * fraction);
            hole.addColorStop(i / 12, `rgba(0,0,0,${pointer.strength * 0.95 * ease})`);
          }
          workCtx!.fillStyle = hole;
          workCtx!.fillRect(0, 0, width, height);
        }
        workCtx!.globalCompositeOperation = "source-over";
        ctx!.drawImage(work, 0, 0, width, height);
      }

      ctx!.font = `${cell * 1.25}px ${fontFamily}`;
      const sweep = ((time / 5300) % 1) * width * 1.6 - width * 0.3;
      for (const p of particles) {
        const age = progress - p.reveal;
        if (age <= 0) continue;
        const arrival = Math.min(1, age / 0.12);
        const fresh = 1 - arrival;
        let near = 0;

        if (hovering) {
          const dx = p.x - pointer.smoothX;
          const dy = p.y - pointer.smoothY;
          const distance = Math.hypot(dx, dy);
          const fraction = Math.max(0, 1 - distance / radius);
          near = fraction * fraction * (3 - 2 * fraction) * pointer.strength;
          const push = near * near * cell * 1.6 / (distance || 1);
          p.offsetX += (dx * push - p.offsetX) * 0.2;
          p.offsetY += (dy * push - p.offsetY) * 0.2;
        } else {
          p.offsetX *= 0.85;
          p.offsetY *= 0.85;
        }

        if (p.top) {
          const edge = wipeProgress < 1 ? Math.max(0, 1 - Math.abs(p.x - (front - fadeWidth * 0.3)) / fadeWidth) : 0;
          const show = Math.max(near, edge * 0.9, fresh * 0.8);
          if (show <= 0.02) continue;
          if (Math.random() < 0.12 * show + fresh * 0.5) p.glyph = randomGlyph(GLYPHS);
          ctx!.fillStyle = `rgba(${Math.round(190 + show * 31)},${Math.round(205 + show * 25)},255,${Math.min(1, show * 1.2)})`;
        } else {
          const lit = Math.max(0, 1 - Math.abs(p.x - sweep) / (width * 0.16)) * (progress >= 1 ? 1 : 0);
          const depth = Math.max(0, (p.y / height - SPLIT) / (1 - SPLIT));
          const fade = clamp01((p.y / height - BLEND) / (FADE_END - BLEND));
          const ramp = fade * fade * (3 - 2 * fade);
          const glow = Math.max(lit * 0.6, near, fresh);
          const alpha = clamp01(((0.98 - depth * 0.42 + lit * 0.25) * ramp + near * 0.6 + fresh * 0.6) * arrival + fresh * 0.4);
          ctx!.fillStyle = `rgba(${Math.round(128 + glow * 93)},${Math.round(146 + glow * 86)},${Math.round(224 + glow * 31)},${alpha})`;
          if (!reduced && ((lit > 0.4 && Math.random() < 0.04) || Math.random() < 0.1 * near + fresh * 0.6)) {
            p.glyph = randomGlyph(GLYPHS);
          }
        }
        ctx!.fillText(p.glyph, p.x + p.offsetX, p.y + cell + p.offsetY);
      }

      if (progress > 0) {
        const glowX = width * (0.5 + 0.05 * Math.sin(time / 4200));
        const glowY = -height * 0.15;
        const intensity = Math.min(1, progress * 1.4);
        ctx!.save();
        ctx!.globalCompositeOperation = "source-atop";
        const tint = ctx!.createRadialGradient(glowX, glowY, 0, glowX, glowY, width * 0.416);
        tint.addColorStop(0, `rgba(150,185,255,${0.55 * intensity})`);
        tint.addColorStop(0.45, `rgba(110,150,255,${0.3 * intensity})`);
        tint.addColorStop(1, "rgba(110,150,255,0)");
        ctx!.fillStyle = tint;
        ctx!.fillRect(0, 0, width, height);
        ctx!.restore();
      }

      ctx!.font = `${Math.max(9, cell * 1.3)}px ${fontFamily}`;
      const dustAlpha = clamp01((progress - 0.5) / 0.5);
      for (const speck of dust) {
        const alpha = (0.15 + 0.3 * (0.5 + 0.5 * Math.sin(time / 900 + speck.phase))) * dustAlpha;
        ctx!.fillStyle = `rgba(200,205,220,${alpha})`;
        ctx!.fillText(speck.glyph, speck.x, speck.y);
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const spark = sparks[i];
        spark.x += spark.vx;
        spark.y += spark.vy;
        spark.vy -= 0.02;
        spark.life -= 0.018;
        if (spark.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx!.fillStyle = `rgba(210,215,235,${spark.life * 0.7})`;
        ctx!.fillText(spark.glyph, spark.x, spark.y);
      }

      root!.dataset.ready = "true";
    }

    function tick(now: number) {
      frameId = 0;
      draw(now);
      syncAnimation();
    }

    function syncAnimation() {
      if (disposed) return;
      const shouldRun = visible && !reduced && document.visibilityState === "visible";
      if (shouldRun && !frameId) frameId = requestAnimationFrame(tick);
      if (!shouldRun && frameId) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      }
    }

    function rebuild() {
      if (disposed) return;
      build();
      if (reduced) draw(performance.now());
      syncAnimation();
    }

    function move(event: PointerEvent) {
      if (reduced || event.pointerType === "touch") return;
      const rect = root!.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (!pointer.on) {
        pointer.smoothX = x;
        pointer.smoothY = y;
      }
      if (Math.hypot(x - pointer.x, y - pointer.y) > 3 && sparks.length < 60 && Math.random() < 0.6) {
        const angle = Math.random() * Math.PI * 2;
        const distance = Math.random() * width * 0.06;
        sparks.push({
          x: x + Math.cos(angle) * distance, y: y + Math.sin(angle) * distance,
          vx: (Math.random() - 0.5) * 0.6, vy: (Math.random() - 0.5) * 0.6,
          glyph: randomGlyph(STRAY), life: 1,
        });
      }
      pointer.on = true;
      pointer.x = x;
      pointer.y = y;
    }

    const leave = () => { pointer.on = false; };
    function motionChange() {
      reduced = motion.matches;
      pointer.on = false;
      pointer.strength = 0;
      sparks = [];
      rebuild();
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) leave();
      syncAnimation();
    }, { threshold: 0.05 });
    const resizeObserver = new ResizeObserver(rebuild);

    rebuild();
    observer.observe(root);
    resizeObserver.observe(root);
    root.addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", syncAnimation);
    motion.addEventListener("change", motionChange);
    document.fonts.ready.then(rebuild);

    return () => {
      disposed = true;
      if (frameId) cancelAnimationFrame(frameId);
      observer.disconnect();
      resizeObserver.disconnect();
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", syncAnimation);
      motion.removeEventListener("change", motionChange);
      delete root.dataset.ready;
    };
  }, [text]);

  return (
    <div ref={rootRef} className={`${className} ${styles.root}`} role="img" aria-label={text}>
      <span className={styles.fallback} aria-hidden="true">{text}</span>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
    </div>
  );
}
