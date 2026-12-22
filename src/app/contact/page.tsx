import type { Metadata } from "next";

import RedirectToSection from "@/components/RedirectToSection";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Old address of the contact page; it now opens that chapter of the long page. */
export default function ContactPage() {
  return <RedirectToSection section="contact" />;
}
