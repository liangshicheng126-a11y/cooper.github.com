import type { Metadata } from "next";

import RedirectToSection from "@/components/RedirectToSection";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Old address of the portfolio page; it now opens that chapter of the long page. */
export default function PortfolioPage() {
  return <RedirectToSection section="portfolio" />;
}
