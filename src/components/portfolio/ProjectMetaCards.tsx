import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type ProjectMetaItem = {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
};

/**
 * Role · time · category facts for a project.
 * Phones: one compact card, one row per fact, so the work starts on the first screen.
 * 640px and wider: separate cards, as before (see .project-meta in globals.css).
 */
export default function ProjectMetaCards({ items }: { items: ProjectMetaItem[] }) {
  return (
    <dl className="project-meta">
      {items.map(({ icon: Icon, label, value }) => (
        <div key={label} className="project-meta__item">
          <Icon className="project-meta__icon" aria-hidden />
          <dt className="project-meta__label">{label}</dt>
          <dd className="project-meta__value">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
