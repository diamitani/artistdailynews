import React from "react";
import Link from "next/link";
import { getArticles, getDailySyncStatus } from "@/lib/adn-db";
import { MOCK_PODCASTS, MOCK_VIDEOS } from "@/lib/mock-articles";
import { Article, CategoryType } from "@/lib/types";
import { BreakingTicker } from "@/components/BreakingTicker";
import { MastheadClocks } from "@/components/MastheadClocks";
import { DailyWireSyncControl } from "@/components/DailyWireSyncControl";
import { FrontPageInteractive } from "@/components/FrontPageInteractive";
import {
  DailyBroadcastPlayer,
  type DailyVideoManifestData,
} from "@/components/DailyBroadcastPlayer";
import { NewsByPlatformSection } from "@/components/NewsByPlatformSection";
import { VideoGallerySection } from "@/components/VideoGallerySection";
import { PodcastPlayer } from "@/components/PodcastPlayer";
import { NewsletterInlineForm } from "@/components/NewsletterInlineForm";
import MostRead from "@/components/MostRead";
import { formatTimeAgo, pickFeaturedStory } from "@/lib/utils";
import DAILY_VIDEO_MANIFEST from "@/data/daily-video.json";
import { ArrowRight, ArrowUpRight, ChevronRight } from "lucide-react";

export const dynamic = "force-dynamic";
export const revalidate = 60;

function hasExternalUrl(url?: string): boolean {
  return !!url && /^https?:\/\//i.test(url.trim());
}

function getEditionNumber(now: Date): number {
  const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const diffDays = Math.floor(
    (now.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24)
  );
  return Math.max(1, diffDays + 1);
}

export default async function Homepage() {
  const rawArticles = await getArticles(80);
  const syncStatus = await getDailySyncStatus();

  // Normalize articles while preserving canonical publisher timestamps
  const articles: Article[] = rawArticles.map((item, idx) => ({
    id: item.id || `art-${idx}`,
    title: item.title,
    slug: item.slug || item.id || `article-${idx}`,
    summary: (item.dek || item.summary || item.why_it_matters || "").slice(0, 260),
    bullets: (item.bullets || [
      "Strategic implications for independent artists, managers, and catalog owners.",
      "Direct verification of distribution splits, rights, and release cadence.",
    ]).slice(0, 3),
    takeaway: (
      item.takeaway ||
      item.why_it_matters ||
      "Review distribution splits and direct-to-fan schedules against today's industry shifts."
    ).slice(0, 220),
    category:
      (item.category as CategoryType) ||
      (item.pillar === "business"
        ? "financial"
        : item.pillar === "culture"
          ? "streaming"
          : "tech-ai"),
    sourceName: item.source_name || item.platform || "Industry Wire",
    sourceUrl: item.url || "",
    originalUrl: item.url || "",
    imageUrl: item.image_url || "",
    publishedAt: item.freshness || item.published_at || "",
    readTimeMinutes: item.read_time_minutes || 3,
    isBreaking: item.is_breaking || idx < 3,
    tags: (item.tags || [item.pillar || "Music"]).slice(0, 3),
  }));

  // Hero always tracks the freshest valid wire story
  const featuredStory = pickFeaturedStory(articles) || articles[0];
  const remaining = articles.filter((a) => a.id !== featuredStory?.id);
  const secondaryLeadStories = remaining.slice(0, 3);
  const fastWireStories = remaining.slice(3, 24);

  // Organize desk columns
  const businessArticles = remaining.filter(
    (a) => a.category === "financial" || a.category === "legal"
  );
  const streamingArticles = remaining.filter(
    (a) => a.category === "streaming" || a.category === "marketing"
  );
  const techArticles = remaining.filter(
    (a) =>
      a.category === "tech-ai" ||
      a.category === "social" ||
      a.category === "tutorials"
  );

  const businessDesk = (
    businessArticles.length >= 5 ? businessArticles : remaining.slice(12, 18)
  ).slice(0, 5);
  const streamingDesk = (
    streamingArticles.length >= 5 ? streamingArticles : remaining.slice(18, 24)
  ).slice(0, 5);
  const techDesk = (
    techArticles.length >= 5 ? techArticles : remaining.slice(24, 30)
  ).slice(0, 5);

  const now = new Date();
  const currentDate = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "America/Chicago",
  });
  const issueNo = getEditionNumber(now);

  const videoManifest = DAILY_VIDEO_MANIFEST as DailyVideoManifestData;
  const storyCount = videoManifest.chapters.filter((c) =>
    c.id.startsWith("story-")
  ).length;

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] selection:bg-[var(--accent-primary)] selection:text-white">
      <div className="noise-overlay" aria-hidden="true" />

      {/* Sleek Obsidian Wire Strip */}
      <BreakingTicker articles={articles.slice(0, 12)} />

      {/* ── BROADSHEET MASTHEAD (Double-Rule Publication Nameplate) ── */}
      <div className="bg-[var(--bg-primary)] border-b-4 border-double border-[var(--text-primary)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3.5 pb-8">
          {/* Dateline + Edition No. + Live Daily RSS Sync Control */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-color)] font-mono text-[11px] text-[var(--text-muted)]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold text-[var(--text-primary)] uppercase tracking-wider">
                {currentDate}
              </span>
              <span aria-hidden="true">&middot;</span>
              <span className="tabular-nums">Vol. III &middot; No. {issueNo}</span>
              <span aria-hidden="true" className="hidden md:inline">&middot;</span>
              <div className="hidden md:block">
                <MastheadClocks />
              </div>
            </div>

            <DailyWireSyncControl
              lastSyncedAt={syncStatus.lastSyncedAt}
              feedsSucceeded={syncStatus.feedsSucceeded}
              dateKey={syncStatus.lastSyncedDateKey || videoManifest.dateKey}
            />
          </div>

          {/* Authoritative Publication Nameplate */}
          <div className="pt-7 pb-1 text-center space-y-2.5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.26em] text-[var(--accent-primary)]">
              Independent Music Trade Press &middot; Powered by Artispreneur
            </p>

            <h1 className="font-serif-headline text-4xl sm:text-6xl lg:text-[72px] font-black tracking-tight text-[var(--text-primary)] leading-[0.96]">
              The Artist Daily News
            </h1>

            <p className="font-serif italic text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl mx-auto">
              Daily music-business journalism, a 60-second broadcast briefing, and direct source links for independent artists.
            </p>
          </div>
        </div>
      </div>

      <main>
        {/* ── BAND 1: ARCHIVAL PAPER — FRONT PAGE COVER & FAST WIRE ── */}
        <div className="bg-[var(--bg-primary)] py-10 sm:py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {featuredStory && (
              <FrontPageInteractive
                featuredStory={featuredStory}
                secondaryLeadStories={secondaryLeadStories}
                fastWireStories={fastWireStories}
                broadcastTeaser={{
                  title: videoManifest.title,
                  durationFormatted: videoManifest.durationFormatted,
                  posterUrl: videoManifest.posterUrl,
                  displayDate: videoManifest.displayDate,
                  storyCount,
                }}
                mostReadNode={<MostRead />}
              />
            )}
          </div>
        </div>

        {/* ── BAND 2: OBSIDIAN SCREENING ROOM — DAILY 60-SECOND BROADCAST VIDEO ── */}
        <DailyBroadcastPlayer manifest={videoManifest} />

        {/* ── BAND 3: CRISP GALLERY WHITE — PUBLISHER INTELLIGENCE DIRECTORY ── */}
        <div
          id="news-by-platform"
          className="bg-[var(--bg-card)] border-b border-[var(--border-color)] py-16 sm:py-20"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <NewsByPlatformSection articles={articles} />
          </div>
        </div>

        {/* ── BAND 4: WARM LIMESTONE — THREE ILLUSTRATED EDITORIAL DESKS ── */}
        <section className="bg-[var(--bg-secondary)] border-b border-[var(--border-color)] py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[var(--text-primary)] pb-4">
              <div className="space-y-1">
                <h2 className="font-serif-headline text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
                  The Desks
                </h2>
                <p className="text-sm text-[var(--text-secondary)]">
                  Dedicated reporting across industry deals, streaming policy, and studio craft.
                </p>
              </div>
              <Link
                href="/news"
                className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[var(--accent-primary)] hover:underline shrink-0"
              >
                <span>Full Chronological Wire</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 lg:gap-0 lg:divide-x lg:divide-[var(--border-highlight)]/60">
              <DeskColumn
                title="Industry & Business"
                href="/topics/financial"
                articles={businessDesk}
                leadPhoto="/images/editorial/studio-lead.jpg"
                leadCaption="Label finance, catalog deals & policy"
                position="left"
              />
              <DeskColumn
                title="Streaming & Releases"
                href="/topics/streaming"
                articles={streamingDesk}
                leadPhoto="/images/editorial/live-stage.jpg"
                leadCaption="Touring, DSP shifts & indie releases"
                position="middle"
              />
              <DeskColumn
                title="Studio & Engineering"
                href="/topics/social"
                articles={techDesk}
                leadPhoto="/images/editorial/synth-desk.jpg"
                leadCaption="Production gear, AI rights & craft"
                position="right"
              />
            </div>
          </div>
        </section>

        {/* ── BAND 5: ARCHIVAL PAPER — VIDEO MASTERCLASSES & AUDIO INTELLIGENCE ── */}
        <div className="bg-[var(--bg-primary)] py-16 sm:py-20 space-y-20">
          <div
            id="video-gallery"
            className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
          >
            <VideoGallerySection videos={MOCK_VIDEOS} />
          </div>

          <section
            id="podcasts-section"
            className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[var(--text-primary)] pb-4">
              <div className="space-y-1">
                <h2 className="font-serif-headline text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
                  Audio Intelligence
                </h2>
                <p className="text-sm text-[var(--text-secondary)]">
                  Long-form conversations with artist managers, label founders, and independent producers.
                </p>
              </div>
              <Link
                href="/podcasts"
                className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[var(--accent-primary)] hover:underline shrink-0"
              >
                <span>All Episodes</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <PodcastPlayer episodes={MOCK_PODCASTS} />
          </section>

          {/* ── BAND 6: MORNING DISPATCH & ARTISPRENEUR ECOSYSTEM STRIP ── */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-4">
            <div className="border-t-2 border-[var(--text-primary)] pt-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-6 space-y-5">
                <h2 className="font-serif-headline text-3xl sm:text-4xl font-bold text-[var(--text-primary)] leading-tight">
                  Start every studio day ahead of the business.
                </h2>
                <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-lg">
                  Get the weekday morning brief alongside verified distributor partner pricing, royalty calculators, and our curated 100-platform directory.
                </p>
                <div className="pt-1">
                  <NewsletterInlineForm variant="light" />
                </div>
              </div>

              <div className="lg:col-span-6 divide-y divide-[var(--border-color)] border-y border-[var(--border-color)]">
                <Link
                  href="/resources"
                  className="group py-4 flex items-center justify-between gap-4 hover:bg-[var(--bg-secondary)]/60 px-2 transition-colors"
                >
                  <div>
                    <span className="font-serif text-lg font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors block">
                      Top 100 Music Platforms &amp; Data Sheets
                    </span>
                    <span className="text-xs text-[var(--text-secondary)]">
                      Exportable daily sheets covering distribution, sync, press, and funding.
                    </span>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] shrink-0" />
                </Link>

                <Link
                  href="/tools"
                  className="group py-4 flex items-center justify-between gap-4 hover:bg-[var(--bg-secondary)]/60 px-2 transition-colors"
                >
                  <div>
                    <span className="font-serif text-lg font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors block">
                      Artist Financial Lab &amp; Split Calculators
                    </span>
                    <span className="text-xs text-[var(--text-secondary)]">
                      Model streaming payouts, sync fees, and release budgets before you sign.
                    </span>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] shrink-0" />
                </Link>

                <Link
                  href="/network"
                  className="group py-4 flex items-center justify-between gap-4 hover:bg-[var(--bg-secondary)]/60 px-2 transition-colors"
                >
                  <div>
                    <span className="font-serif text-lg font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors block">
                      Verified Creator Partner Deals
                    </span>
                    <span className="text-xs text-[var(--text-secondary)]">
                      Member pricing across distribution, mastering, and studio tools.
                    </span>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] shrink-0" />
                </Link>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

function DeskColumn({
  title,
  href,
  articles,
  leadPhoto,
  leadCaption,
  position,
}: {
  title: string;
  href: string;
  articles: Article[];
  leadPhoto: string;
  leadCaption: string;
  position: "left" | "middle" | "right";
}) {
  const padClass =
    position === "left"
      ? "lg:pr-8"
      : position === "middle"
        ? "lg:px-8"
        : "lg:pl-8";

  const lead = articles[0];
  const rest = articles.slice(1);

  return (
    <div className={`space-y-5 ${padClass}`}>
      <div className="flex items-center justify-between pb-2.5 border-b border-[var(--text-primary)]">
        <h3 className="font-serif text-xl font-bold text-[var(--text-primary)]">
          {title}
        </h3>
        <Link
          href={href}
          className="inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
        >
          <span>Desk</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Illustrated Lead Story for Each Desk */}
      {lead && (
        <article className="group space-y-3 pb-4 border-b border-[var(--border-highlight)]/60">
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-md bg-[#141413] border border-[var(--border-color)]">
            <img
              src={leadPhoto}
              alt={lead.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent pointer-events-none" />
            <span className="absolute bottom-2.5 left-3 font-mono text-[10px] text-white/90 uppercase tracking-wider">
              {leadCaption}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[var(--text-muted)]">
              <span className="uppercase tracking-wider font-semibold text-[var(--accent-primary)] truncate">
                01 &middot; {lead.sourceName}
              </span>
              <span className="shrink-0 tabular-nums">
                {formatTimeAgo(lead.publishedAt)}
              </span>
            </div>

            <h4 className="font-serif-headline text-lg font-bold text-[var(--text-primary)] leading-snug group-hover:text-[var(--accent-primary)] transition-colors line-clamp-2">
              {hasExternalUrl(lead.originalUrl) ? (
                <a
                  href={lead.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {lead.title}
                </a>
              ) : (
                <Link href={`/news/${lead.slug}`}>{lead.title}</Link>
              )}
            </h4>

            {lead.summary && (
              <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                {lead.summary}
              </p>
            )}
          </div>
        </article>
      )}

      {/* Compact Numbered Dispatches 02–05 */}
      <ol className="divide-y divide-[var(--border-highlight)]/50">
        {rest.map((article, idx) => {
          const outbound = hasExternalUrl(article.originalUrl);
          return (
            <li key={article.id || idx} className="py-3 first:pt-0 group">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-[11px] font-bold text-[var(--accent-primary)] shrink-0 tabular-nums">
                  0{idx + 2}
                </span>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[var(--text-muted)]">
                    <span className="uppercase tracking-wider font-semibold truncate">
                      {article.sourceName}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatTimeAgo(article.publishedAt)}
                    </span>
                  </div>

                  <h4 className="font-serif font-semibold text-[15px] text-[var(--text-primary)] leading-snug group-hover:text-[var(--accent-primary)] transition-colors line-clamp-2">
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
                  </h4>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
