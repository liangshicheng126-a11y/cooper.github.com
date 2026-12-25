export type StaticWork = {
  id: string;
  title: string;
  desc?: string;
  href: string;
  linkLabel: string;
};

/** Plain links to the works, for when the interactive decks cannot load (see .static-fallback). */
export default function StaticWorkList({ works }: { works: StaticWork[] }) {
  return (
    <ul className="divide-y divide-white/10 border-y border-white/10">
      {works.map((work) => (
        <li key={work.id}>
          <a href={work.href} className="block py-4">
            <span className="block text-lg font-bold">{work.title}</span>
            {work.desc && (
              <span className="mt-1 block text-sm leading-relaxed text-foreground/60">{work.desc}</span>
            )}
            <span className="mt-2 block text-sm font-bold">
              {work.linkLabel} <span aria-hidden>→</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
