import type { Metadata } from "next";

import RedirectToSection from "@/components/RedirectToSection";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Old address of the about page; it now opens that chapter of the long page. */
export default function AboutPage() {
  return <RedirectToSection section="about" />;
}
