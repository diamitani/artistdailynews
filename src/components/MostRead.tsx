import Link from "next/link";
import { getMostRead } from "../lib/analytics";

/**
 * "Most Read This Week" module — async server component.
 * Renders null when there is no analytics data (honest empty state).
 */
export default async function MostRead() {
  const items = await getMostRead(5, 7);

  if (!items || items.length === 0) return null;

  return (
    <aside
      className="pt-6 border-t border-[var(--text-primary)] space-y-4"
      aria-label="Most read this week"
    >
      <h3 className="font-serif text-lg font-bold text-[var(--text-primary)]">
        Most Read This Week
      </h3>

      <ol className="divide-y divide-[var(--border-color)]">
        {items.map((item, i) => (
          <li key={item.slug} className="py-3 first:pt-0 flex items-baseline gap-3">
            <span
              aria-hidden="true"
              className="font-mono-data text-xs font-bold text-[var(--accent-primary)] shrink-0"
            >
              0{i + 1}
            </span>
            <div className="min-w-0">
              <Link
                href={`/news/${item.slug}`}
                className="text-pretty font-serif text-[15px] font-semibold leading-snug text-[var(--text-primary)] transition-colors hover:text-[var(--accent-primary)]"
              >
                {item.title || item.slug.replace(/-/g, " ")}
              </Link>
              <p className="mt-1 font-mono text-[10px] text-[var(--text-muted)]">
                {item.sourceName ? `${item.sourceName} · ` : ""}
                {item.views.toLocaleString()}{" "}
                {item.views === 1 ? "read" : "reads"}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </aside>
  );
}
