import type { ReactNode } from "react";

/**
 * What a project page shows until its scripts have run. The static part stays hidden
 * unless they never arrive (<html data-static-fallback>, see clientRecovery.ts).
 */
export default function ProjectLoading({ compact, children }: { compact?: boolean; children?: ReactNode }) {
  return (
    <>
      <div className="project-loading pb-8 animate-pulse w-full">
        <div className={`mb-8 h-6 rounded-lg bg-white/10 ${compact ? "w-40" : "w-32"}`} />
        <div className={`mb-6 w-2/3 max-w-md rounded-xl bg-white/10 ${compact ? "h-10" : "h-12"}`} />
        {!compact && <div className="mb-12 h-48 rounded-3xl bg-white/5 sm:h-64" />}
      </div>
      <div className="static-fallback pb-8 w-full">
        {children}
        <p className="mt-10 text-sm leading-relaxed text-foreground/60">
          网络不稳定，页面没有完整载入。
          <br />
          <span lang="en">The connection is unstable, so this page did not load completely.</span>
        </p>
        {/* A plain link to the current address reloads the page without any script. */}
        <a
          href=""
          className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#f4f4f5] px-5 text-sm font-bold text-[#09090b]"
        >
          重新载入 / Reload
        </a>
      </div>
    </>
  );
}
