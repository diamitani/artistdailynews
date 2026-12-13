"use client";

import { useState, useMemo, useEffect, type ReactNode } from "react";
import Link from "next/link";
import { Article } from "@/lib/types";
import { formatTimeAgo } from "@/lib/utils";
import { resolveArticleImage } from "@/lib/editorial-images";
import { SummaryDrawer } from "@/components/SummaryDrawer";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  ExternalLink,
  FileText,
  Play,
  X,
} from "lucide-react";

interface BroadcastTeaser {
  title: string;
  durationFormatted: string;
  posterUrl: string;
  displayDate: string;
  storyCount: number;
}

interface FrontPageInteractiveProps {
  featuredStory: Article;
  secondaryLeadStories: Article[];
  fastWireStories: Article[];
  broadcastTeaser: BroadcastTeaser;
  mostReadNode?: ReactNode;
}

const WIRE_TABS = [
  { id: "all", label: "All Wire" },
  { id: "business", label: "Business" },
  { id: "streaming", label: "Streaming" },
  { id: "tech", label: "Tech" },
] as const;

type WireTabId = (typeof WIRE_TABS)[number]["id"];

const STORAGE_KEY = "adn_reading_list_v1";

function hasExternalUrl(url?: string): boolean {
  return !!url && /^https?:\/\//i.test(url.trim());
}

function EditorialPhoto({
  src,
  fallback,
  alt,
  className,
}: {
  src: string;
  fallback: string;
  alt: string;
  className?: string;
}) {
  const [imgSrc, setImgSrc] = useState(src || fallback);

  return (
    <img
      src={imgSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        if (imgSrc !== fallback) setImgSrc(fallback);
      }}
      className={className}
    />
  );
}

export function FrontPageInteractive({
  featuredStory,
  secondaryLeadStories,
  fastWireStories,
  broadcastTeaser,
  mostReadNode,
}: FrontPageInteractiveProps) {
  const [drawerArticle, setDrawerArticle] = useState<Article | null>(null);
  const [activeWireTab, setActiveWireTab] = useState<WireTabId>("all");
  const [savedArticles, setSavedArticles] = useState<Article[]>([]);
  const [readingListOpen, setReadingListOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSavedArticles(parsed);
      }
    } catch {
      // ignore localStorage read failures
    }
  }, []);

  const isSaved = (id: string) => savedArticles.some((a) => a.id === id);

  const toggleSave = (article: Article) => {
    setSavedArticles((prev) => {
      const exists = prev.some((a) => a.id === article.id);
      const next = exists
        ? prev.filter((a) => a.id !== article.id)
        : [article, ...prev].slice(0, 30);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const filteredWire = useMemo(() => {
    if (activeWireTab === "all") return fastWireStories.slice(0, 9);
    const matched = fastWireStories.filter((item) => {
      if (activeWireTab === "business") {
        return item.category === "financial" || item.category === "legal";
      }
      if (activeWireTab === "streaming") {
        return item.category === "streaming" || item.category === "marketing";
      }
      return (
        item.category === "tech-ai" ||
        item.category === "social" ||
        item.category === "tutorials"
      );
    });
    return (matched.length > 0 ? matched : fastWireStories).slice(0, 9);
  }, [fastWireStories, activeWireTab]);

  const featuredUrl =
    featuredStory?.originalUrl || featuredStory?.sourceUrl || "";
  const hasFeaturedUrl = hasExternalUrl(featuredUrl);
  const featuredImage = resolveArticleImage(
    featuredStory?.imageUrl,
    featuredStory?.category
  );

  const secondaryFallbacks = [
    "/images/editorial/live-stage.jpg",
    "/images/editorial/vinyl-pressing.jpg",
    "/images/editorial/synth-desk.jpg",
  ];

  const handleJumpToBroadcast = () => {
    const el = document.getElementById("daily-broadcast");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      window.dispatchEvent(new CustomEvent("adn:play-daily-broadcast"));
    }
  };

  return (
    <>
      <section className="space-y-12">
        {/* Asymmetric Front Page: 8-Col Magazine Lead Cover + 4-Col Broadcast Card & Fast Wire */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left 8 Cols: Editorial Lead Story */}
          <article className="lg:col-span-8 space-y-6">
            {/* Full-Bleed Magazine Photography with Editorial Caption Bar */}
            <figure className="space-y-2">
              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-md bg-[#141413] border border-[var(--border-color)] group">
                <EditorialPhoto
                  src={featuredImage}
                  fallback="/images/editorial/studio-lead.jpg"
                  alt={featuredStory.title}
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.02]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent pointer-events-none" />
                <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-4">
                  <div className="space-y-1">
                    <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#F5C100] font-semibold block">
                      Lead Dispatch &middot; {featuredStory.sourceName}
                    </span>
                    <span className="font-mono text-[11px] text-white/80 block tabular-nums">
                      {formatTimeAgo(featuredStory.publishedAt)} &middot;{" "}
                      {featuredStory.readTimeMinutes || 3} min read
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleSave(featuredStory)}
                    aria-label={
                      isSaved(featuredStory.id)
                        ? "Remove from reading list"
                        : "Save to reading list"
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-[11px] font-mono font-medium transition-colors cursor-pointer backdrop-blur-sm ${
                      isSaved(featuredStory.id)
                        ? "bg-[#C0272D] text-white"
                        : "bg-black/60 text-white hover:bg-black/80 border border-white/20"
                    }`}
                  >
                    <Bookmark
                      className={`w-3.5 h-3.5 ${
                        isSaved(featuredStory.id) ? "fill-current" : ""
                      }`}
                    />
                    <span>{isSaved(featuredStory.id) ? "Saved" : "Save"}</span>
                  </button>
                </div>
              </div>
              <figcaption className="flex items-center justify-between font-serif italic text-xs text-[var(--text-muted)]">
                <span>
                  Fig. 01 — Coverage filed via {featuredStory.sourceName}
                </span>
                <span className="font-mono not-italic text-[10px] uppercase tracking-wider">
                  Source Verified
                </span>
              </figcaption>
            </figure>

            {/* Authoritative Headline & Editorial Body */}
            <div className="space-y-4">
              <h2 className="font-serif-headline text-3xl sm:text-4xl lg:text-[46px] font-bold text-[var(--text-primary)] leading-[1.06] tracking-tight">
                {hasFeaturedUrl ? (
                  <a
                    href={featuredUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[var(--accent-primary)] transition-colors"
                  >
                    {featuredStory.title}
                  </a>
                ) : (
                  featuredStory.title
                )}
              </h2>

              <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed text-pretty max-w-3xl">
                {featuredStory.summary ||
                  "Key reporting from the independent music wire tracking licensing shifts, streaming economics, and artist leverage."}
              </p>

              {/* Editorial Takeaway Callout (Warm Limestone Surface, Zero Heavy Left Border) */}
              {featuredStory.bullets && featuredStory.bullets.length > 0 && (
                <div className="p-5 sm:p-6 rounded-md bg-[var(--bg-secondary)] border border-[var(--border-color)] space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-sm font-bold text-[var(--text-primary)]">
                      Key Takeaways for Independent Artists
                    </h3>
                    <span className="font-mono text-[10px] text-[var(--text-muted)] uppercase tracking-wider">
                      Executive Brief
                    </span>
                  </div>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 text-sm text-[var(--text-primary)] leading-snug">
                    {featuredStory.bullets.slice(0, 2).map((b, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="font-mono text-xs text-[var(--accent-primary)] font-bold pt-0.5 tabular-nums">
                          0{idx + 1}
                        </span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Lead Actions */}
              <div className="pt-2 flex flex-wrap items-center gap-3">
                {hasFeaturedUrl && (
                  <a
                    href={featuredUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-brand text-xs"
                  >
                    <span>Read Original Report</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => setDrawerArticle(featuredStory)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-[var(--border-color)] hover:border-[var(--text-primary)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>30-Second Brief</span>
                </button>

                <Link
                  href={`/news/${featuredStory.slug}`}
                  className="inline-flex items-center gap-1 px-2 py-2 text-xs font-mono font-medium text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors"
                >
                  <span>Full Briefing Page</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </article>

          {/* Right 4 Cols: Broadcast Mini-Monitor + Open Fast Wire */}
          <aside className="lg:col-span-4 lg:border-l lg:border-[var(--border-color)] lg:pl-8 space-y-7">
            {/* Instant Above-the-Fold 60s Daily Video Card */}
            <button
              type="button"
              onClick={handleJumpToBroadcast}
              className="group w-full text-left rounded-md overflow-hidden bg-[#141413] text-[#F7F4EE] border border-[#141413] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
            >
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-black">
                <img
                  src={broadcastTeaser.posterUrl}
                  alt={broadcastTeaser.title}
                  className="w-full h-full object-cover opacity-90 group-hover:scale-[1.03] group-hover:opacity-100 transition-all duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="w-12 h-12 rounded-full bg-[#C0272D] text-white flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform pl-0.5">
                    <Play className="w-5 h-5 fill-current" />
                  </span>
                </div>
                <span className="absolute bottom-2.5 right-2.5 bg-black/80 px-2 py-0.5 rounded font-mono text-[10px] text-[#F5C100] font-semibold tabular-nums">
                  {broadcastTeaser.durationFormatted} HD
                </span>
              </div>

              <div className="p-4 space-y-1">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-[#F5C100]">
                  <span>Today&apos;s Broadcast</span>
                  <span>{broadcastTeaser.storyCount} Stories</span>
                </div>
                <p className="font-serif text-base font-bold text-white leading-snug group-hover:text-[#F5C100] transition-colors">
                  Watch the 60-Second Daily Music Briefing
                </p>
                <p className="text-xs text-[#BDB6AA]">
                  Narrated recap of today&apos;s top trade dispatches &rarr;
                </p>
              </div>
            </button>

            {/* The Fast Wire */}
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--text-primary)] pb-2.5 gap-2">
                <h3 className="font-serif text-xl font-bold text-[var(--text-primary)]">
                  The Fast Wire
                </h3>

                <div className="flex items-center gap-3 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => setReadingListOpen(true)}
                    className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                  >
                    <Bookmark
                      className={`w-3.5 h-3.5 ${
                        savedArticles.length > 0
                          ? "fill-[var(--accent-primary)] text-[var(--accent-primary)]"
                          : ""
                      }`}
                    />
                    <span className="tabular-nums">
                      Saved ({savedArticles.length})
                    </span>
                  </button>
                  <Link
                    href="/news"
                    className="font-medium text-[var(--accent-primary)] hover:underline inline-flex items-center gap-0.5"
                  >
                    <span>All</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>

              {/* Clean Segmented Wire Tabs */}
              <div className="flex items-center gap-1 p-1 rounded-md bg-[var(--bg-secondary)]">
                {WIRE_TABS.map((tab) => {
                  const active = activeWireTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveWireTab(tab.id)}
                      className={`flex-1 py-1.5 px-2 rounded text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? "bg-[var(--bg-card)] text-[var(--text-primary)] font-semibold shadow-xs"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Hairline-Separated Wire List */}
              <div className="divide-y divide-[var(--border-color)]">
                {filteredWire.map((item, idx) => {
                  const saved = isSaved(item.id);
                  return (
                    <article
                      key={item.id || idx}
                      className="py-3.5 first:pt-1 group"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[var(--text-muted)] mb-1">
                        <span className="font-semibold uppercase tracking-wider text-[var(--accent-primary)] truncate">
                          {item.sourceName}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {formatTimeAgo(item.publishedAt)}
                        </span>
                      </div>

                      <h4 className="font-serif font-semibold text-[15px] text-[var(--text-primary)] leading-snug group-hover:text-[var(--accent-primary)] transition-colors line-clamp-2">
                        {hasExternalUrl(item.originalUrl) ? (
                          <a
                            href={item.originalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {item.title}
                          </a>
                        ) : (
                          <Link href={`/news/${item.slug}`}>{item.title}</Link>
                        )}
                      </h4>

                      <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)]">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setDrawerArticle(item)}
                            className="hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                          >
                            30s Brief
                          </button>
                          <span aria-hidden="true">&middot;</span>
                          <Link
                            href={`/news/${item.slug}`}
                            className="hover:text-[var(--text-primary)] transition-colors"
                          >
                            Story page
                          </Link>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleSave(item)}
                          aria-label={saved ? "Remove bookmark" : "Save story"}
                          className={`transition-colors cursor-pointer ${
                            saved
                              ? "text-[var(--accent-primary)]"
                              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          <Bookmark
                            className={`w-3.5 h-3.5 ${
                              saved ? "fill-current" : ""
                            }`}
                          />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>

            {mostReadNode}
          </aside>
        </div>

        {/* Secondary Editorial Triad (3 Columns Separated by Hairline Rules + Photography) */}
        <div className="pt-8 border-t border-[var(--border-color)]">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-0 md:divide-x md:divide-[var(--border-color)]">
            {secondaryLeadStories.map((story, idx) => {
              const fallback =
                secondaryFallbacks[idx % secondaryFallbacks.length];
              const thumb = resolveArticleImage(story.imageUrl, story.category);
              const storyUrl = story.originalUrl || story.sourceUrl || "";
              const hasStoryUrl = hasExternalUrl(storyUrl);
              const saved = isSaved(story.id);

              return (
                <article
                  key={story.id || idx}
                  className={`group flex flex-col justify-between space-y-4 ${
                    idx === 0
                      ? "md:pr-8"
                      : idx === 1
                        ? "md:px-8"
                        : "md:pl-8"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-md bg-[#141413] border border-[var(--border-color)]">
                      <EditorialPhoto
                        src={thumb}
                        fallback={fallback}
                        alt={story.title}
                        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                      />
                    </div>

                    <div className="flex items-center justify-between font-mono text-[11px] text-[var(--text-muted)]">
                      <span className="font-semibold uppercase tracking-wider text-[var(--accent-primary)] truncate">
                        {story.sourceName}
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {formatTimeAgo(story.publishedAt)}
                      </span>
                    </div>

                    <h3 className="font-serif-headline text-xl font-bold text-[var(--text-primary)] leading-snug group-hover:text-[var(--accent-primary)] transition-colors line-clamp-2">
                      {hasStoryUrl ? (
                        <a
                          href={storyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {story.title}
                        </a>
                      ) : (
                        <Link href={`/news/${story.slug}`}>{story.title}</Link>
                      )}
                    </h3>

                    {story.summary && (
                      <p className="text-sm text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                        {story.summary}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between font-mono text-[11px]">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setDrawerArticle(story)}
                        className="font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                      >
                        30s Brief
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSave(story)}
                        className={`inline-flex items-center gap-1 transition-colors cursor-pointer ${
                          saved
                            ? "text-[var(--accent-primary)] font-semibold"
                            : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <Bookmark
                          className={`w-3 h-3 ${saved ? "fill-current" : ""}`}
                        />
                        <span>{saved ? "Saved" : "Save"}</span>
                      </button>
                    </div>

                    <Link
                      href={`/news/${story.slug}`}
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 transition-colors tabular-nums"
                    >
                      <span>{story.readTimeMinutes || 3} min</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Reading List Slide-Over Drawer */}
      {readingListOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Saved Reading List"
        >
          <div
            className="flex-1 cursor-pointer"
            onClick={() => setReadingListOpen(false)}
          />
          <div className="w-full max-w-md bg-[var(--bg-primary)] border-l border-[var(--border-color)] h-full overflow-y-auto p-6 sm:p-7 flex flex-col justify-between shadow-2xl">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[var(--text-primary)] pb-4">
                <div>
                  <h3 className="font-serif text-xl font-bold text-[var(--text-primary)]">
                    My Reading List
                  </h3>
                  <p className="font-mono text-[11px] text-[var(--text-muted)]">
                    Saved locally on this device
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReadingListOpen(false)}
                  aria-label="Close reading list"
                  className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {savedArticles.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <p className="font-serif text-base text-[var(--text-primary)]">
                    No saved dispatches yet
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] max-w-xs mx-auto">
                    Click the bookmark icon on any story across the front page or wire to keep it here for later reading.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border-color)]">
                  {savedArticles.map((art) => (
                    <li key={art.id} className="py-4 first:pt-0 space-y-2">
                      <div className="flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)]">
                        <span className="uppercase tracking-wider text-[var(--accent-primary)] font-semibold">
                          {art.sourceName}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleSave(art)}
                          className="hover:text-[var(--accent-primary)] cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                      <h4 className="font-serif text-base font-bold text-[var(--text-primary)] leading-snug">
                        {hasExternalUrl(art.originalUrl) ? (
                          <a
                            href={art.originalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-[var(--accent-primary)]"
                          >
                            {art.title}
                          </a>
                        ) : (
                          <Link
                            href={`/news/${art.slug}`}
                            onClick={() => setReadingListOpen(false)}
                            className="hover:text-[var(--accent-primary)]"
                          >
                            {art.title}
                          </Link>
                        )}
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          setReadingListOpen(false);
                          setDrawerArticle(art);
                        }}
                        className="font-mono text-[11px] text-[var(--accent-primary)] hover:underline cursor-pointer"
                      >
                        Open 30s Brief &rarr;
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {savedArticles.length > 0 && (
              <div className="pt-4 border-t border-[var(--border-color)] flex justify-between items-center font-mono text-xs">
                <span className="text-[var(--text-muted)] tabular-nums">
                  {savedArticles.length} saved
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSavedArticles([]);
                    try {
                      window.localStorage.removeItem(STORAGE_KEY);
                    } catch {
                      // ignore
                    }
                  }}
                  className="text-[var(--text-secondary)] hover:text-[var(--accent-primary)] cursor-pointer"
                >
                  Clear all
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <SummaryDrawer
        article={drawerArticle}
        onClose={() => setDrawerArticle(null)}
      />
    </>
  );
}
