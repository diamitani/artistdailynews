import Link from "next/link";
import { NewsletterInlineForm } from "@/components/NewsletterInlineForm";
import { ArrowUpRight } from "lucide-react";

const SECTIONS = [
  { href: "/news", label: "Today's Wire" },
  { href: "/topics/financial", label: "Industry & Business" },
  { href: "/topics/streaming", label: "Streaming & Releases" },
  { href: "/topics/social", label: "Studio & Engineering" },
  { href: "/#daily-broadcast", label: "Daily 60s Broadcast" },
  { href: "/#news-by-platform", label: "Publisher Directory" },
];

const ECOSYSTEM_LINKS = [
  { href: "/library", label: "27+ Channel Library" },
  { href: "/podcasts", label: "Audio & Podcasts" },
  { href: "/resources", label: "Top 100 Resources & Sheets" },
  { href: "/tools", label: "Financial Lab" },
  { href: "/network", label: "Partner Deals" },
  { href: "/press-pass", label: "Creator Badge" },
];

const PUBLICATION_LINKS = [
  { href: "/about", label: "About" },
  { href: "/editorial-standards", label: "Editorial Standards" },
  { href: "/corrections", label: "Corrections" },
  { href: "/advertise", label: "Advertise" },
  { href: "/api/news/feed?format=rss", label: "RSS Feed", external: true },
];

export function Footer() {
  return (
    <footer className="bg-[var(--bg-primary)] border-t border-[var(--text-primary)] text-[var(--text-secondary)]">
      {/* Editorial Dispatch Row */}
      <div className="border-b border-[var(--border-color)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="max-w-lg">
              <h3 className="font-serif text-2xl font-bold text-[var(--text-primary)] tracking-tight">
                The morning dispatch for independent artists
              </h3>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Daily music-business reporting, licensing shifts, and verified source links delivered before studio hours.
              </p>
            </div>
            <NewsletterInlineForm variant="light" />
          </div>
        </div>
      </div>

      {/* Main Colophon Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
          {/* Brand Colophon */}
          <div className="lg:col-span-2 space-y-5">
            <Link href="/" className="inline-flex items-center gap-3 group">
              <img
                src="/artispreneur-logo.png"
                alt="Artispreneur — Artist Daily News"
                className="w-9 h-9 object-contain shrink-0"
              />
              <span className="font-serif font-black text-lg text-[var(--text-primary)] tracking-tight whitespace-nowrap">
                ARTIST DAILY{" "}
                <span className="text-[var(--accent-primary)]">NEWS</span>
              </span>
            </Link>

            <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-sm">
              Independent music trade journalism and daily broadcast intelligence—original executive summaries paired with direct links to every canonical publisher.
            </p>

            <div className="pt-2 border-t border-[var(--border-color)] max-w-sm flex items-center justify-between text-xs">
              <div>
                <span className="font-semibold text-[var(--text-primary)] block">
                  Powered by Artispreneur
                </span>
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  Art Means Business.
                </span>
              </div>
              <a
                href="https://artispreneur.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
              >
                <span>artispreneur.com</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Desks */}
          <div className="space-y-3.5">
            <h4 className="font-serif text-sm font-bold text-[var(--text-primary)]">
              Desks
            </h4>
            <ul className="space-y-2.5 text-sm">
              {SECTIONS.map((section) => (
                <li key={section.href}>
                  <Link
                    href={section.href}
                    className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                  >
                    {section.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Creator Ecosystem */}
          <div className="space-y-3.5">
            <h4 className="font-serif text-sm font-bold text-[var(--text-primary)]">
              Library &amp; Tools
            </h4>
            <ul className="space-y-2.5 text-sm">
              {ECOSYSTEM_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Publication */}
          <div className="space-y-3.5">
            <h4 className="font-serif text-sm font-bold text-[var(--text-primary)]">
              Publication
            </h4>
            <ul className="space-y-2.5 text-sm">
              {PUBLICATION_LINKS.map((link) => (
                <li key={link.href}>
                  {link.external ? (
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                    >
                      <span>{link.label}</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </a>
                  ) : (
                    <Link
                      href={link.href}
                      className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                    >
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Legal Line */}
      <div className="border-t border-[var(--border-color)] py-5 text-[var(--text-muted)] text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>
            &copy; {new Date().getFullYear()} Artist Daily News &middot; An{" "}
            <a
              href="https://artispreneur.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors font-medium"
            >
              Artispreneur
            </a>{" "}
            publication.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <Link href="/privacy" className="hover:text-[var(--text-primary)] transition-colors">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-[var(--text-primary)] transition-colors">
              Terms
            </Link>
            <Link href="/editorial-standards" className="hover:text-[var(--text-primary)] transition-colors">
              Editorial Standards
            </Link>
            <Link href="/corrections" className="hover:text-[var(--text-primary)] transition-colors">
              Corrections
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
