"use client";

import { useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Eraser,
  Languages,
  Maximize2,
  Ticket,
  Waves,
} from "lucide-react";
import GalleryLightbox from "@/components/GalleryLightbox";
import { useTranslation } from "@/locales/LanguageProvider";

type Fact = { label: string; value: string };
type Metric = {
  value: string;
  label: string;
  detail: string;
  beforeText: string;
  afterText: string;
};
type Shot = { label: string; alt: string; notes: string[] };
type Problem = { title: string; body: string };
type Action = { title: string; what: string; why: string; points: string[] };
type FunnelStep = { stage: string; changes: string; effect: string };
type MeasureRow = { metric: string; formula: string; change: string; direction: string };

export type DaeguAquariumCaseCopy = {
  overview: { sectionTitle: string; items: Fact[] };
  metrics: {
    sectionTitle: string;
    beforeLabel: string;
    afterLabel: string;
    source: string;
    highlights: Metric[];
    items: Metric[];
  };
  compare: {
    sectionTitle: string;
    openImage: string;
    before: Shot;
    after: Shot;
  };
  problems: { sectionTitle: string; items: Problem[] };
  actions: {
    sectionTitle: string;
    whatLabel: string;
    whyLabel: string;
    items: Action[];
  };
  impact: {
    sectionTitle: string;
    intro: string;
    funnel: FunnelStep[];
    metricsTitle: string;
    columns: { metric: string; formula: string; change: string; direction: string };
    rows: MeasureRow[];
    directionLabels: { up: string; down: string };
  };
};

/*
 * Real first-screen captures at 1440×900. "Before" is the original homepage
 * markup and styles with the redesign layer removed; "after" is the live
 * redesign. Pins are percentages of the frame and follow the notes' order.
 */
const COMPARE_SHOTS = {
  before: {
    src: "/photos/portfolio/p2/daegu-aquarium/compare/before-desktop.webp",
    pins: [
      { x: 32.5, y: 6 },
      { x: 69, y: 18 },
      { x: 90, y: 19.3 },
    ],
  },
  after: {
    src: "/photos/portfolio/p2/daegu-aquarium/compare/after-desktop.webp",
    pins: [
      { x: 6.2, y: 55.2 },
      { x: 6.2, y: 76 },
      { x: 90.5, y: 93.1 },
      { x: 78.8, y: 6.2 },
    ],
  },
} as const;

const ACTION_ICONS: LucideIcon[] = [Ticket, CalendarClock, Eraser, Languages, Waves];

const sectionTitleClass =
  "text-3xl sm:text-4xl font-bold tracking-tight mb-8 sm:mb-10";

const pad = (index: number) => String(index + 1).padStart(2, "0");

/*
 * Bar lengths for the before/after comparison, in the same order as the copy.
 * Highlights are indexed to "before = 100"; items use the raw counts.
 */
const METRIC_BARS = {
  highlights: [
    { before: 100, after: 116.7, trend: "up" },
    { before: 100, after: 62.6, trend: "down" },
    { before: 100, after: 121.3, trend: "up" },
  ],
  items: [
    { before: 4, after: 1 },
    { before: 3, after: 1 },
    { before: 1, after: 3 },
  ],
} as const;

type BarData = { before: number; after: number };

function MetricBars({
  bars,
  item,
  beforeLabel,
  afterLabel,
}: {
  bars: BarData;
  item: Metric;
  beforeLabel: string;
  afterLabel: string;
}) {
  const max = Math.max(bars.before, bars.after);
  const rows = [
    { key: "before", label: beforeLabel, ratio: bars.before / max, text: item.beforeText },
    { key: "after", label: afterLabel, ratio: bars.after / max, text: item.afterText },
  ];
  return (
    <div
      className="case-bars"
      role="img"
      aria-label={`${beforeLabel} ${item.beforeText}, ${afterLabel} ${item.afterText}`}
    >
      {rows.map((row) => (
        <div key={row.key} className={`case-bars__row case-bars__row--${row.key}`} aria-hidden="true">
          <span className="case-bars__label">{row.label}</span>
          <span className="case-bars__track">
            <span
              className="case-bars__fill"
              style={{ width: `${Math.max(row.ratio * 100, 4)}%` }}
            />
          </span>
          <span className="case-bars__value">{row.text}</span>
        </div>
      ))}
    </div>
  );
}

/* Grow the bars once when the block scrolls into view; skipped for reduced motion. */
function useBarsReveal() {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"static" | "pending" | "shown">("static");
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const tier = document.documentElement.dataset.motionTier;
    const reduce =
      tier === "reduced" ||
      tier === "minimal" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.85) return;
    setState("pending");
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setState("shown");
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return { ref, state };
}

function MetricValue({ value }: { value: string }) {
  const parts = value.split("→").map((part) => part.trim());
  if (parts.length !== 2) {
    return <span className="case-metric__to">{value}</span>;
  }
  return (
    <>
      <span className="case-metric__from">{parts[0]}</span>
      <span className="case-metric__arrow">→</span>
      <span className="case-metric__to">{parts[1]}</span>
    </>
  );
}

function CompareFigure({
  kind,
  shot,
  openImage,
  onOpen,
}: {
  kind: "before" | "after";
  shot: Shot;
  openImage: string;
  onOpen: () => void;
}) {
  const { src, pins } = COMPARE_SHOTS[kind];
  return (
    <figure className={`case-compare__figure case-compare__figure--${kind}`}>
      <p className="case-compare__label">{shot.label}</p>
      <button
        type="button"
        className="case-compare__frame"
        onClick={onOpen}
        aria-haspopup="dialog"
        aria-label={`${shot.label} · ${openImage}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={shot.alt}
          width={1440}
          height={900}
          loading="lazy"
          decoding="async"
        />
        {pins.map((pin, index) => (
          <span
            key={index}
            className="case-compare__pin"
            style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
            aria-hidden
          >
            {index + 1}
          </span>
        ))}
        <span className="case-compare__zoom" aria-hidden>
          <Maximize2 className="h-4 w-4" />
        </span>
      </button>
      <figcaption>
        <ol className="case-compare__notes">
          {shot.notes.map((note, index) => (
            <li key={note}>
              <span className="case-compare__number" aria-hidden>
                {index + 1}
              </span>
              <span>{note}</span>
            </li>
          ))}
        </ol>
      </figcaption>
    </figure>
  );
}

export default function DaeguAquariumCaseStudy({
  copy,
}: {
  copy: DaeguAquariumCaseCopy;
}) {
  const { overview, metrics, compare, problems, actions, impact } = copy;
  const { t } = useTranslation();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const comparePhotos = [COMPARE_SHOTS.before.src, COMPARE_SHOTS.after.src];
  const barsReveal = useBarsReveal();

  return (
    <>
      <section aria-labelledby="daegu-case-overview" className="mb-16 lg:mb-24">
        <h2
          id="daegu-case-overview"
          className="mb-4 text-sm font-semibold uppercase tracking-widest text-indigo-300/80"
        >
          {overview.sectionTitle}
        </h2>
        <div className="case-frame">
          <dl className="case-facts">
            {overview.items.map((item) => (
              <div key={item.label} className="case-facts__item">
                <dt className="mb-2 text-xs font-semibold tracking-wide text-foreground/55 sm:text-sm">
                  {item.label}
                </dt>
                <dd className="text-sm leading-relaxed text-foreground/85 sm:text-base">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-labelledby="daegu-case-metrics" className="mb-16 lg:mb-24">
        <h2 id="daegu-case-metrics" className={sectionTitleClass}>
          {metrics.sectionTitle}
        </h2>
        <div ref={barsReveal.ref} className="case-frame" data-bars={barsReveal.state}>
          <ul className="case-metrics case-metrics--highlights">
            {metrics.highlights.map((item, index) => {
              const bars = METRIC_BARS.highlights[index] ?? { before: 1, after: 1, trend: "up" };
              const TrendIcon = bars.trend === "down" ? ArrowDownRight : ArrowUpRight;
              return (
                <li key={item.label} className="case-metric case-metric--highlight">
                  <p className="case-metric__value case-metric__value--big">
                    <span className="case-metric__trend" aria-hidden="true">
                      <TrendIcon size={22} strokeWidth={2.4} />
                    </span>
                    <span className="case-metric__to">{item.value}</span>
                  </p>
                  <h3 className="case-metric__label">{item.label}</h3>
                  <p className="case-metric__detail">{item.detail}</p>
                  <MetricBars
                    bars={bars}
                    item={item}
                    beforeLabel={metrics.beforeLabel}
                    afterLabel={metrics.afterLabel}
                  />
                </li>
              );
            })}
          </ul>
          <ul className="case-metrics">
            {metrics.items.map((item, index) => (
              <li key={item.label} className="case-metric">
                <p className="case-metric__value">
                  <MetricValue value={item.value} />
                </p>
                <h3 className="case-metric__label">{item.label}</h3>
                <p className="case-metric__detail">{item.detail}</p>
                <MetricBars
                  bars={METRIC_BARS.items[index] ?? { before: 1, after: 1 }}
                  item={item}
                  beforeLabel={metrics.beforeLabel}
                  afterLabel={metrics.afterLabel}
                />
              </li>
            ))}
          </ul>
          <p className="case-metrics__source">{metrics.source}</p>
        </div>
      </section>

      <section aria-labelledby="daegu-case-compare" className="mb-16 lg:mb-24">
        <h2 id="daegu-case-compare" className={sectionTitleClass}>
          {compare.sectionTitle}
        </h2>
        <div className="case-compare">
          <CompareFigure
            kind="before"
            shot={compare.before}
            openImage={compare.openImage}
            onOpen={() => setLightboxIndex(0)}
          />
          <CompareFigure
            kind="after"
            shot={compare.after}
            openImage={compare.openImage}
            onOpen={() => setLightboxIndex(1)}
          />
        </div>
      </section>

      <section aria-labelledby="daegu-case-problems" className="mb-16 lg:mb-24">
        <h2 id="daegu-case-problems" className={sectionTitleClass}>
          {problems.sectionTitle}
        </h2>
        <ol className="case-problems">
          {problems.items.map((item, index) => (
            <li key={item.title} className="case-problems__item">
              <span className="case-index">{pad(index)}</span>
              <h3 className="mb-3 text-lg font-bold tracking-tight sm:text-xl">{item.title}</h3>
              <p className="text-sm leading-relaxed text-foreground/70 sm:text-base">{item.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="daegu-case-actions" className="mb-16 lg:mb-24">
        <h2 id="daegu-case-actions" className={sectionTitleClass}>
          {actions.sectionTitle}
        </h2>
        <div className="screening-analysis">
          {actions.items.map((item, index) => {
            const Icon = ACTION_ICONS[index] ?? Ticket;
            return (
              <article key={item.title} className="screening-analysis__chapter">
                <header className="screening-analysis__heading">
                  <span className="screening-analysis__icon">
                    <Icon className="h-5 w-5 text-indigo-500" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="case-index mb-1">{pad(index)}</p>
                    <h3 className="text-xl font-bold tracking-tight sm:text-2xl">{item.title}</h3>
                  </div>
                </header>
                <div className="screening-analysis__content">
                  <div className="screening-analysis__prose space-y-6 leading-relaxed text-foreground/75">
                    <div>
                      <p className="case-action__label">{actions.whatLabel}</p>
                      <p className="text-base sm:text-lg">{item.what}</p>
                    </div>
                    <div>
                      <p className="case-action__label">{actions.whyLabel}</p>
                      <p className="text-base sm:text-lg">{item.why}</p>
                    </div>
                  </div>
                  <ul className="screening-analysis__points">
                    {item.points.map((point) => (
                      <li
                        key={point}
                        className="flex gap-3 text-sm leading-relaxed text-foreground/65 sm:text-base"
                      >
                        <span className="screening-analysis__bullet" aria-hidden />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="daegu-case-impact" className="mb-16 lg:mb-24">
        <h2 id="daegu-case-impact" className={sectionTitleClass}>
          {impact.sectionTitle}
        </h2>
        <p className="mb-8 max-w-3xl text-base leading-relaxed text-foreground/70 sm:text-lg">
          {impact.intro}
        </p>
        <div className="case-frame">
          <ol className="case-funnel">
            {impact.funnel.map((step, index) => (
              <li key={step.stage} className="case-funnel__step">
                <span className="case-index">{pad(index)}</span>
                <h3 className="mb-3 text-lg font-bold tracking-tight sm:text-xl">{step.stage}</h3>
                <p className="case-funnel__changes">{step.changes}</p>
                <p className="case-funnel__effect">
                  <ArrowRight className="mt-[0.2em] h-4 w-4 flex-none text-indigo-400" aria-hidden />
                  <span>{step.effect}</span>
                </p>
              </li>
            ))}
          </ol>
        </div>

        <h3 className="mb-5 mt-14 text-xl font-bold tracking-tight sm:text-2xl">
          {impact.metricsTitle}
        </h3>
        <div className="case-measure">
          <table className="case-measure__table">
            <thead>
              <tr>
                <th scope="col">{impact.columns.metric}</th>
                <th scope="col">{impact.columns.formula}</th>
                <th scope="col">{impact.columns.change}</th>
                <th scope="col">{impact.columns.direction}</th>
              </tr>
            </thead>
            <tbody>
              {impact.rows.map((row) => {
                const down = row.direction === "down";
                const DirectionIcon = down ? ArrowDownRight : ArrowUpRight;
                return (
                  <tr key={row.metric}>
                    <th scope="row" data-label={impact.columns.metric}>
                      {row.metric}
                    </th>
                    <td data-label={impact.columns.formula}>{row.formula}</td>
                    <td data-label={impact.columns.change}>{row.change}</td>
                    <td data-label={impact.columns.direction}>
                      <span className="case-measure__direction">
                        <DirectionIcon className="h-4 w-4" aria-hidden />
                        {down ? impact.directionLabels.down : impact.directionLabels.up}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {lightboxIndex !== null && (
        <GalleryLightbox
          photos={comparePhotos}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onIndexChange={setLightboxIndex}
          backLabel={t.portfolio.projectDetail.lightboxBack}
          closeLabel={t.portfolio.projectDetail.lightboxClose}
          altPrefix={compare.sectionTitle}
          galleryLabel={compare.sectionTitle}
        />
      )}
    </>
  );
}
