"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Article } from "@/lib/types";
import { formatTimeAgo } from "@/lib/utils";
import { SummaryDrawer } from "@/components/SummaryDrawer";
import { ExternalLink, ArrowUpRight } from "lucide-react";

interface NewsByPlatformSectionProps {
  articles: Article[];
  onQuickRead?: (article: Article) => void;
}

interface PlatformDefinition {
  id: string;
  name: string;
  category: string;
  description: string;
  url: string;
  internal?: boolean;
  matches: (article: Article) => boolean;
}

const PLATFORMS: PlatformDefinition[] = [
  {
    id: "all",
    name: "All Publishers",
    category: "Aggregated Wire",
    description:
      "Verified music-business publications, streaming desks, and independent creator communities synced daily.",
    url: "/news",
    internal: true,
    matches: () => true,
  },
  {
    id: "mbw",
    name: "Music Business Worldwide",
    category: "Industry Finance",
    description:
      "Record label revenue, streaming economics, catalog valuations, and executive shifts across global markets.",
    url: "https://musicbusinessworldwide.com",
    matches: (a) =>
      a.sourceName.toLowerCase().includes("music business") ||
      a.sourceName.toLowerCase().includes("mbw"),
  },
  {
    id: "billboard",
    name: "Billboard Pro",
    category: "Charts & Business",
    description:
      "Chart analytics, touring regulations, ticketing policy, and major publishing agreements.",
    url: "https://billboard.com/business",
    matches: (a) => a.sourceName.toLowerCase().includes("billboard"),
  },
  {
    id: "digitalmusicnews",
    name: "Digital Music News",
    category: "Streaming & Copyright",
    description:
      "Daily reporting on music tech litigation, AI licensing frameworks, and royalty distribution.",
    url: "https://digitalmusicnews.com",
    matches: (a) =>
      a.sourceName.toLowerCase().includes("digital music news") ||
      a.sourceName.toLowerCase().includes("dmn"),
  },
  {
    id: "musictech",
    name: "MusicTech",
    category: "Studio & AI Policy",
    description:
      "Production tools, AI copyright battles, DAW releases, and studio workflow reporting.",
    url: "https://musictech.com",
    matches: (a) => a.sourceName.toLowerCase().includes("musictech"),
  },
  {
    id: "pitchfork",
    name: "Pitchfork",
    category: "Criticism & Culture",
    description:
      "Album criticism, emerging independent features, and tour announcements.",
    url: "https://pitchfork.com",
    matches: (a) => a.sourceName.toLowerCase().includes("pitchfork"),
  },
  {
    id: "bandcamp",
    name: "Bandcamp Daily",
    category: "Direct-to-Fan",
    description:
      "Underground releases, physical vinyl culture, and independent direct-to-fan ecosystems.",
    url: "https://daily.bandcamp.com",
    matches: (a) => a.sourceName.toLowerCase().includes("bandcamp"),
  },
  {
    id: "stereogum",
    name: "Stereogum",
    category: "Indie & Releases",
    description:
      "Independent release coverage, premiere streams, and festival lineups.",
    url: "https://stereogum.com",
    matches: (a) => a.sourceName.toLowerCase().includes("stereogum"),
  },
  {
    id: "soundonsound",
    name: "Sound on Sound",
    category: "Engineering",
    description:
      "Recording techniques, mixing hardware reviews, and mastering acoustics.",
    url: "https://soundonsound.com",
    matches: (a) =>
      a.sourceName.toLowerCase().includes("sound on sound") ||
      a.sourceName.toLowerCase().includes("soundonsound"),
  },
  {
    id: "hypebot",
    name: "Hypebot",
    category: "DIY Marketing",
    description:
      "Independent artist marketing, direct-to-consumer merch, and release strategy.",
    url: "https://hypebot.com",
    matches: (a) => a.sourceName.toLowerCase().includes("hypebot"),
  },
];

function hasExternalUrl(url?: string): boolean {
  return !!url && /^https?:\/\//i.test(url.trim());
}

export function NewsByPlatformSection({
  articles,
  onQuickRead,
}: NewsByPlatformSectionProps) {
  const [selectedPlatformId, setSelectedPlatformId] = useState<string>("all");
  const [drawerArticle, setDrawerArticle] = useState<Article | null>(null);

  const selectedPlatform = useMemo(() => {
    return PLATFORMS.find((p) => p.id === selectedPlatformId) || PLATFORMS[0];
  }, [selectedPlatformId]);

  const countsByPlatform = useMemo(() => {
    const counts: Record<string, number> = {};
    PLATFORMS.forEach((p) => {
      counts[p.id] =
        p.id === "all" ? articles.length : articles.filter(p.matches).length;
    });
    return counts;
  }, [articles]);

  const filteredArticles = useMemo(() => {
    if (selectedPlatform.id === "all") {
      return articles.slice(0, 9);
    }
    const matched = articles.filter(selectedPlatform.matches);
    return matched.length > 0 ? matched.slice(0, 9) : articles.slice(0, 6);
  }, [articles, selectedPlatform]);

  const handleBriefClick = (article: Article) => {
    if (onQuickRead) {
      onQuickRead(article);
    } else {
      setDrawerArticle(article);
    }
  };

  return (
    <>
      <section className="space-y-7">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--text-primary)] pb-4">
          <div className="space-y-1.5">
            <h2 className="font-serif-headline text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
              News by Publisher
            </h2>
            <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
              {selectedPlatform.description}
            </p>
          </div>

          <div className="shrink-0">
            {selectedPlatform.internal ? (
              <Link
                href={selectedPlatform.url}
                className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[var(--accent-primary)] hover:underline"
              >
                <span>Open Full Chronological Wire</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <a
                href={selectedPlatform.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[var(--accent-primary)] hover:underline"
              >
                <span>Visit {selectedPlatform.name}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Clean Monochrome Publisher Filter Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {PLATFORMS.map((platform) => {
            const isSelected = platform.id === selectedPlatformId;
            const count = countsByPlatform[platform.id] || 0;
            return (
              <button
                key={platform.id}
                type="button"
                onClick={() => setSelectedPlatformId(platform.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                  isSelected
                    ? "bg-[#141413] text-[#F7F4EE] border-[#141413]"
                    : "bg-[var(--bg-card)] text-[var(--text-secondary)] border-[var(--border-color)] hover:border-[var(--text-primary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span>{platform.name}</span>
                {count > 0 && (
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      isSelected ? "text-[#F5C100]" : "text-[var(--text-muted)]"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Clean 3-Column Editorial Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-7">
          {filteredArticles.map((article, idx) => {
            const outbound = hasExternalUrl(article.originalUrl);
            return (
              <article
                key={article.id || idx}
                className="group flex flex-col justify-between pt-4 border-t border-[var(--border-color)] space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[var(--text-muted)]">
                    <span className="font-semibold uppercase tracking-wider text-[var(--accent-primary)] truncate">
                      {article.sourceName || selectedPlatform.name}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatTimeAgo(article.publishedAt)}
                    </span>
                  </div>

                  <h3 className="font-serif-headline text-lg font-bold text-[var(--text-primary)] leading-snug group-hover:text-[var(--accent-primary)] transition-colors line-clamp-2">
                    {outbound ? (
                      <a
                        href={article.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {article.title}
                      </a>
                    ) : (
                      <Link href={`/news/${article.slug}`}>{article.title}</Link>
                    )}
                  </h3>

                  {article.summary && (
                    <p className="text-sm text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                      {article.summary}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => handleBriefClick(article)}
                    className="font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                  >
                    30s Brief
                  </button>

                  <Link
                    href={`/news/${article.slug}`}
                    className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                  >
                    <span>Story Page</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <SummaryDrawer
        article={drawerArticle}
        onClose={() => setDrawerArticle(null)}
      />
    </>
  );
}
