"use client";

import { useEffect, type CSSProperties } from "react";
import { useIntroPlayback } from "@/components/motion/IntroPlaybackContext";
import { getIntroElapsedMs, INTRO_TIMING, markIntroPlayed } from "@/lib/openingIntro";
import { useTranslation } from "@/locales/LanguageProvider";

const WORDMARK = Array.from("COOPER.");

/**
 * First-visit intro. The animation itself is CSS (globals.css) and starts with the
 * first paint, so the page keeps downloading behind it instead of behind a black
 * screen. This component only decides when to release it: after the entrance has
 * played AND the page is ready in the visitor's language. If the page is still
 * loading when the entrance ends, the last frame holds while the signal dot
 * breathes. The intro cannot be skipped.
 */
export default function OpeningSequence() {
  const {
    shouldPlayIntro,
    introComplete,
    setIntroActive,
    setIntroComplete,
    setIntroMode,
  } = useIntroPlayback();
  const { mounted } = useTranslation();
  const playing = shouldPlayIntro && !introComplete;

  // Keep the page still while the intro covers it (CSS does the same before scripts load).
  useEffect(() => {
    if (!playing) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [playing]);

  useEffect(() => {
    if (!playing || !mounted) return;

    const root = document.documentElement;
    const finish = () => {
      markIntroPlayed();
      setIntroMode("idle");
      setIntroActive(false);
      setIntroComplete(true);
      root.removeAttribute("data-intro-active");
      root.removeAttribute("data-intro-needed");
      root.removeAttribute("data-intro-release");
    };

    // Scripts this late: the CSS failsafe has already revealed the page, so just tidy up.
    if (getIntroElapsedMs() >= INTRO_TIMING.cssFailsafeMs) {
      finish();
      return;
    }

    let finishTimer: ReturnType<typeof setTimeout> | undefined;
    const releaseTimer = setTimeout(() => {
      setIntroMode("handoff");
      root.setAttribute("data-intro-release", "");
      finishTimer = setTimeout(finish, INTRO_TIMING.releaseMs);
    }, Math.max(0, INTRO_TIMING.entranceMs - getIntroElapsedMs()));

    return () => {
      clearTimeout(releaseTimer);
      if (finishTimer) clearTimeout(finishTimer);
    };
  }, [mounted, playing, setIntroActive, setIntroComplete, setIntroMode]);

  // Rendered on every page and hidden by CSS unless <html data-intro-active> is set,
  // so the server HTML and the first client render always match.
  return (
    <div className="opening-sequence" aria-hidden>
      <div className="opening-sequence__shutter opening-sequence__shutter--top" />
      <div className="opening-sequence__shutter opening-sequence__shutter--bottom" />
      <div className="opening-sequence__stage">
        <span className="opening-sequence__signal" />
        <span className="opening-sequence__aperture" />
        <span className="opening-sequence__wordmark">
          {WORDMARK.map((glyph, index) => (
            <span
              key={`${glyph}-${index}`}
              data-opening-glyph
              style={{ "--i": index } as CSSProperties}
            >
              {glyph}
            </span>
          ))}
        </span>
      </div>
    </div>
  );
}
