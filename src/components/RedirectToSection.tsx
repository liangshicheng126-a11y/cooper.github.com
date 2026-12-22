"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { sectionHref, type PageSectionId } from "@/lib/pageSections";

/**
 * The former separate pages (/portfolio/, /about/, …) now live on the long page.
 * Old links keep working: the inline script moves on before anything is painted,
 * and the effect covers navigation inside the running app.
 */
export default function RedirectToSection({ section }: { section: PageSectionId }) {
  const router = useRouter();

  useEffect(() => {
    // Already on its way through the inline script: a second, in-app move would race with it.
    if ((window as Window & { __cooperRedirecting?: boolean }).__cooperRedirecting) return;
    router.replace(window.location.hash ? `/${window.location.hash}` : sectionHref(section));
  }, [router, section]);

  return (
    <>
      <script
        dangerouslySetInnerHTML={{
          __html: `window.__cooperRedirecting=true;location.replace("../"+location.search+(location.hash||"#${section}"))`,
        }}
      />
      <noscript>
        <meta httpEquiv="refresh" content={`0;url=../#${section}`} />
      </noscript>
    </>
  );
}
