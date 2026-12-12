/**
 * Grey placeholder shown while the scripts load (see .page-skeleton in globals.css).
 * Pure markup: CSS shows it only after 0.8s and only until <html data-app-ready>.
 */
export default function PageSkeleton() {
  return (
    <div className="page-skeleton" aria-hidden>
      <div className="page-skeleton__header" />
      <div className="page-skeleton__main">
        <div className="page-skeleton__block page-skeleton__title" />
        <div className="page-skeleton__block page-skeleton__line" />
        <div className="page-skeleton__block page-skeleton__line page-skeleton__line--short" />
        <div className="page-skeleton__block page-skeleton__panel" />
      </div>
    </div>
  );
}
