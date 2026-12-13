import * as fs from "fs";
import * as path from "path";
import { INITIAL_FEEDS } from "./feeds-config";
import { fetchAndParseFeed, normalizeCanonicalUrl, stripRssBoilerplate } from "./rss-parser";
import { Article, FeedSource } from "./types";
import { resolveArticleImage } from "./editorial-images";
import QUARANTINE_JSON from "../data/quarantine.json";

export interface DailySyncStatus {
  lastSyncedAt: string | null;
  lastSyncedDateKey: string | null;
  feedsAttempted: number;
  feedsSucceeded: number;
  liveItemCount: number;
  mode: "daily-auto" | "cron" | "manual" | "cache";
  nextDailySyncLabel: string;
}

interface DailyRssCachePayload {
  status: DailySyncStatus;
  items: any[];
  articles: Article[];
}

const CACHE_FILE = path.join("/tmp", "adn-daily-rss-cache.json");
// Refresh at least once every calendar day (America/Chicago) AND every 4 hours on active traffic
const MAX_CACHE_AGE_MS = 4 * 60 * 60 * 1000;

const QUARANTINED_IDS: Set<string> = new Set(
  Array.isArray((QUARANTINE_JSON as any)?.items)
    ? (QUARANTINE_JSON as any).items.map((q: any) => q.id)
    : []
);

const SUSPECT_DEATH_RE =
  /\b(obituary|dead at|dies at|died at|passes away|passed away|found dead|has died|killed in|dead aged)\b/i;

declare global {
  var __adn_daily_rss_cache: DailyRssCachePayload | undefined;
  var __adn_daily_rss_inflight: Promise<DailyRssCachePayload> | undefined;
  var __adn_articles_db: Article[] | undefined;
}

export function getChicagoDateKey(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function determinePillar(art: Article): "business" | "culture" | "social" {
  const text = (art.title + " " + art.summary).toLowerCase();
  if (
    art.category === "financial" ||
    art.category === "legal" ||
    text.includes("royalt") ||
    text.includes("payout") ||
    text.includes("catalog") ||
    text.includes("deal") ||
    text.includes("business") ||
    text.includes("contract") ||
    text.includes("earnings") ||
    text.includes("valuation") ||
    text.includes("acquisition") ||
    text.includes("copyright") ||
    text.includes("lawsuit")
  ) {
    return "business";
  }
  if (
    art.category === "social" ||
    art.category === "tutorials" ||
    art.category === "podcasts" ||
    art.category === "opportunities" ||
    art.category === "tech-ai" ||
    text.includes("interview") ||
    text.includes("studio") ||
    text.includes("plugin") ||
    text.includes("synth") ||
    text.includes("masterclass") ||
    text.includes("producer") ||
    text.includes("guide")
  ) {
    return "social";
  }
  return "culture";
}

export function determinePlatform(art: Article): string {
  const text = (art.title + " " + art.summary + " " + art.sourceName).toLowerCase();
  if (text.includes("tiktok") || text.includes("reels") || text.includes("short-form")) return "TikTok";
  if (text.includes("youtube") || text.includes("video")) return "YouTube";
  if (text.includes("podcast") || text.includes("audio")) return "Podcast";
  if (text.includes("instagram") || text.includes("social")) return "Instagram";
  if (text.includes("spotify") || text.includes("apple music") || text.includes("streaming")) return "Streaming";
  return "Web";
}

function readDiskCache(): DailyRssCachePayload | null {
  try {
    if (!fs.existsSync(CACHE_FILE)) return null;
    const raw = fs.readFileSync(CACHE_FILE, "utf8");
    const parsed = JSON.parse(raw) as DailyRssCachePayload;
    if (parsed && Array.isArray(parsed.items) && parsed.status) {
      return parsed;
    }
  } catch {
    // ignore read errors in ephemeral environments
  }
  return null;
}

function writeDiskCache(payload: DailyRssCachePayload): void {
  try {
    fs.writeFileSync(CACHE_FILE, JSON.stringify(payload), "utf8");
  } catch {
    // ignore if filesystem is read-only
  }
}

function isCacheFresh(payload: DailyRssCachePayload | null | undefined): boolean {
  if (!payload || !payload.status.lastSyncedAt || payload.items.length === 0) {
    return false;
  }
  const todayKey = getChicagoDateKey();
  if (payload.status.lastSyncedDateKey !== todayKey) {
    return false; // New calendar day -> trigger fresh daily pull!
  }
  const ageMs = Date.now() - new Date(payload.status.lastSyncedAt).getTime();
  return !isNaN(ageMs) && ageMs < MAX_CACHE_AGE_MS;
}

function syncIntoGlobalArticlesStore(articles: Article[]): void {
  if (!articles.length) return;
  const existing = global.__adn_articles_db || [];
  const byUrl = new Map<string, Article>();
  for (const a of articles) {
    const key = normalizeCanonicalUrl(a.originalUrl || a.sourceUrl || a.slug);
    if (key && !byUrl.has(key)) byUrl.set(key, a);
  }
  for (const a of existing) {
    const key = normalizeCanonicalUrl(a.originalUrl || a.sourceUrl || a.slug);
    if (key && !byUrl.has(key)) byUrl.set(key, a);
  }
  global.__adn_articles_db = Array.from(byUrl.values()).slice(0, 600);
}

export async function syncDailyRssFeeds(options?: {
  force?: boolean;
  mode?: "daily-auto" | "cron" | "manual";
  maxFeeds?: number;
}): Promise<DailyRssCachePayload> {
  const force = options?.force ?? false;
  const mode = options?.mode ?? "daily-auto";
  const maxFeeds = options?.maxFeeds ?? 22;

  // Check memory cache first, then disk cache
  if (!force) {
    if (isCacheFresh(global.__adn_daily_rss_cache)) {
      return global.__adn_daily_rss_cache!;
    }
    const disk = readDiskCache();
    if (isCacheFresh(disk)) {
      global.__adn_daily_rss_cache = disk!;
      syncIntoGlobalArticlesStore(disk!.articles || []);
      return disk!;
    }
  }

  // Coalesce concurrent requests into one active RSS sweep
  if (global.__adn_daily_rss_inflight && !force) {
    return global.__adn_daily_rss_inflight;
  }

  const run = (async (): Promise<DailyRssCachePayload> => {
    const enabledFeeds: FeedSource[] = INITIAL_FEEDS.filter(
      (f) => f.enabled && (f.tier === "tier1" || f.tier === "tier2")
    )
      .sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99))
      .slice(0, maxFeeds);

    const seenUrls = new Set<string>();
    const seenTitles = new Set<string>();
    const parsedArticles: Article[] = [];
    let feedsSucceeded = 0;

    // Fetch all enabled feeds in parallel with a tight timeout for fast initial SSR
    const batchSize = 22;
    for (let i = 0; i < enabledFeeds.length; i += batchSize) {
      const batch = enabledFeeds.slice(i, i + batchSize);
      const settled = await Promise.allSettled(
        batch.map((feed) => fetchAndParseFeed(feed, 4500))
      );

      settled.forEach((res) => {
        if (res.status === "fulfilled" && Array.isArray(res.value) && res.value.length > 0) {
          feedsSucceeded++;
          for (const art of res.value) {
            if (QUARANTINED_IDS.has(art.id)) continue;
            if (SUSPECT_DEATH_RE.test(art.title + " " + art.summary)) continue;

            const canonical = normalizeCanonicalUrl(art.originalUrl || art.sourceUrl || "");
            const normTitle = art.title.toLowerCase().replace(/[^a-z0-9]/g, "");
            if (!canonical || seenUrls.has(canonical) || seenTitles.has(normTitle)) continue;

            // Reject future-dated noise (> 1h ahead)
            if (art.publishedAt) {
              const ms = new Date(art.publishedAt).getTime();
              if (!isNaN(ms) && ms > Date.now() + 60 * 60 * 1000) continue;
            }

            seenUrls.add(canonical);
            seenTitles.add(normTitle);
            parsedArticles.push({
              ...art,
              summary: stripRssBoilerplate(art.summary),
              imageUrl: resolveArticleImage(art.imageUrl, art.category),
            });
          }
        }
      });
    }

    // Sort strictly newest-first by valid publisher timestamp
    parsedArticles.sort((a, b) => {
      const aMs = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const bMs = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return (isNaN(bMs) ? 0 : bMs) - (isNaN(aMs) ? 0 : aMs);
    });

    const adnItems = parsedArticles.map((art) => {
      const pillar = determinePillar(art);
      return {
        id: art.id,
        slug: art.slug,
        title: art.title,
        url: art.originalUrl || art.sourceUrl,
        source_name: art.sourceName,
        source_url: art.sourceUrl,
        platform: determinePlatform(art),
        pillar,
        category: art.category,
        dek: art.summary,
        summary: art.summary,
        why_it_matters: art.takeaway || art.summary,
        bullets: art.bullets,
        takeaway: art.takeaway,
        freshness: art.publishedAt || "",
        published_at: art.publishedAt || "",
        ingested_at: art.ingestedAt || new Date().toISOString(),
        image_url: art.imageUrl,
        read_time_minutes: art.readTimeMinutes || 3,
        is_breaking: art.isBreaking || false,
        author: art.author || `${art.sourceName} Desk`,
        tags: art.tags || [art.sourceName],
      };
    });

    const nowIso = new Date().toISOString();
    const payload: DailyRssCachePayload = {
      status: {
        lastSyncedAt: nowIso,
        lastSyncedDateKey: getChicagoDateKey(),
        feedsAttempted: enabledFeeds.length,
        feedsSucceeded,
        liveItemCount: adnItems.length,
        mode,
        nextDailySyncLabel: "06:00 UTC Daily",
      },
      items: adnItems,
      articles: parsedArticles,
    };

    if (adnItems.length > 0) {
      global.__adn_daily_rss_cache = payload;
      writeDiskCache(payload);
      syncIntoGlobalArticlesStore(parsedArticles);
    }

    return payload;
  })();

  global.__adn_daily_rss_inflight = run;
  run.finally(() => {
    if (global.__adn_daily_rss_inflight === run) {
      global.__adn_daily_rss_inflight = undefined;
    }
  });

  // For automated background SSR sync on a cold container, bound wait time so
  // initial page loads and dev server health checks stay fast while the full
  // 22-feed sweep finishes populating the daily cache in the background.
  if (mode === "daily-auto" && !force) {
    const stale = global.__adn_daily_rss_cache || readDiskCache();
    const timeoutFallback: DailyRssCachePayload = stale || {
      status: {
        lastSyncedAt: null,
        lastSyncedDateKey: getChicagoDateKey(),
        feedsAttempted: 0,
        feedsSucceeded: 0,
        liveItemCount: 0,
        mode: "cache",
        nextDailySyncLabel: "06:00 UTC Daily",
      },
      items: [],
      articles: [],
    };
    return Promise.race([
      run,
      new Promise<DailyRssCachePayload>((resolve) =>
        setTimeout(() => resolve(timeoutFallback), 1800)
      ),
    ]);
  }

  return await run;
}

export function getCachedDailySyncStatus(): DailySyncStatus {
  const cached = global.__adn_daily_rss_cache || readDiskCache();
  if (cached?.status) {
    return cached.status;
  }
  return {
    lastSyncedAt: null,
    lastSyncedDateKey: null,
    feedsAttempted: 0,
    feedsSucceeded: 0,
    liveItemCount: 0,
    mode: "cache",
    nextDailySyncLabel: "06:00 UTC Daily",
  };
}
