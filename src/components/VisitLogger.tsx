"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

import { useActiveSection } from "@/lib/sectionSpy";
import { pageForPathname, startVisitLog, type VisitLog } from "@/lib/visitLog";

/** Reports the chapter or page on screen to the private visit log. Shows nothing itself. */
export default function VisitLogger() {
  const pathname = usePathname() ?? "/";
  const section = useActiveSection();
  const logRef = useRef<VisitLog | null>(null);
  const page = pathname === "/" ? section : pageForPathname(pathname);

  useEffect(() => {
    logRef.current = startVisitLog();
    return () => {
      logRef.current?.stop();
      logRef.current = null;
    };
  }, []);

  // After the effect above, so the first page is reported too.
  useEffect(() => {
    logRef.current?.show(page);
  }, [page]);

  return null;
}
