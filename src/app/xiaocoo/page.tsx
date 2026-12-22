import type { Metadata } from "next";

import RedirectToSection from "@/components/RedirectToSection";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Old address of the xiaocoo page; it now opens that chapter of the long page. */
export default function XiaocooPage() {
  return <RedirectToSection section="xiaocoo" />;
}
