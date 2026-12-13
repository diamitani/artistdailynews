import * as fs from "fs";
import * as path from "path";
import { createClient } from "@supabase/supabase-js";
import QUARANTINE_JSON from "../data/quarantine.json";
import {
  syncDailyRssFeeds,
  getCachedDailySyncStatus,
  DailySyncStatus,
} from "./rss-sync";
import { normalizeCanonicalUrl, stripRssBoilerplate } from "./rss-parser";
import { resolveArticleImage } from "./editorial-images";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder";

export const adnDb = createClient(supabaseUrl, supabaseKey);

const QUARANTINED_IDS: Set<string> = new Set(
  Array.isArray((QUARANTINE_JSON as any)?.items)
    ? (QUARANTINE_JSON as any).items.map((q: any) => q.id)
    : []
);

declare global {
  var __adn_seed_items_cache: any[] | undefined;
  var __adn_supabase_backoff_until: number | undefined;
}

function isSupabaseReachable(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || url.includes("placeholder.supabase.co")) return false;
  if (
    global.__adn_supabase_backoff_until &&
    Date.now() < global.__adn_supabase_backoff_until
  ) {
    return false;
  }
  return true;
}

async function withTimeout<T>(promise: PromiseLike<T>, ms = 1500): Promise<T> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Supabase timeout")), ms)
    ),
  ]);
}

function getValidDateMs(item: any): number {
  const raw = item?.freshness || item?.published_at || item?.publishedAt || "";
  if (!raw) return 0;
  const ms = new Date(raw).getTime();
  if (isNaN(ms) || ms > Date.now() + 60 * 60 * 1000) return 0;
  return ms;
}

/**
 * Lazily load and cache the top 220 seed items from disk instead of statically
 * bundling the 4MB adn_items.json into Next.js server webpack chunks.
 */
function loadSeedItems(): any[] {
  if (global.__adn_seed_items_cache) {
    return global.__adn_seed_items_cache;
  }
  try {
    const filePath = path.join(process.cwd(), "src", "data", "adn_items.json");
    if (fs.existsSync(filePath)) {
      const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
      if (Array.isArray(raw)) {
        const cleaned = raw
          .filter((i: any) => i && !QUARANTINED_IDS.has(i.id))
          .sort((a: any, b: any) => getValidDateMs(b) - getValidDateMs(a))
          .slice(0, 220);
        global.__adn_seed_items_cache = cleaned;
        return cleaned;
      }
    }
  } catch (err) {
    console.warn("[ADN DB] Failed to load local seed items:", err);
  }
  global.__adn_seed_items_cache = [];
  return [];
}

function excludeQuarantined(items: any[]): any[] {
  return items.filter((i) => !QUARANTINED_IDS.has(i?.id));
}

export async function getDailySyncStatus(): Promise<DailySyncStatus> {
  return getCachedDailySyncStatus();
}

export async function getLatestIssue() {
  const liveArticles = await getArticles(40);
  const seedItems = liveArticles.length > 0 ? liveArticles : loadSeedItems();

  if (isSupabaseReachable()) {
    try {
      const { data, error } = await withTimeout(
        adnDb
          .from("adn_issues")
          .select(
            `
          *,
          lead_item:lead_item_id (*)
        `
          )
          .order("issue_date", { ascending: false })
          .limit(1)
          .single(),
        1500
      );

      if (data && !error) {
        return data;
      }
    } catch {
      global.__adn_supabase_backoff_until = Date.now() + 5 * 60 * 1000;
    }
  }

  const datedSeeds = seedItems
    .map((i: any) => ({ item: i, ms: getValidDateMs(i) }))
    .filter((c) => c.ms > 0)
    .sort((a, b) => b.ms - a.ms);

  const leadItem = datedSeeds[0]?.item || seedItems[0] || {
    id: "lead-01",
    title: "Music Industry Royalties & Rights Overhaul",
    dek: "Independent artists and catalogue owners navigate shifting streaming payout policies and mechanical licensing standards.",
    why_it_matters:
      "Actionable steps to audit ISRC codes and reclaim black-box publishing earnings across all DSPs.",
    url: "https://musicbusinessworldwide.com",
    source_name: "Music Business Worldwide",
    action:
      "Check ASCAP/BMI split sheets and audit distributor royalty payout thresholds.",
  };

  const toRail = (i: any) => ({
    title: i.title,
    platform: i.platform || i.source_name || "Web",
    time: i.freshness || i.published_at || "",
    url: i.url,
  });

  const cultureRail = seedItems
    .filter((i) => i.pillar === "culture")
    .slice(0, 4)
    .map(toRail);
  const businessRail = seedItems
    .filter((i) => i.pillar === "business")
    .slice(0, 4)
    .map(toRail);
  const socialRail = seedItems
    .filter((i) => i.pillar === "social")
    .slice(0, 4)
    .map(toRail);

  return {
    id: "adn-issue-live",
    issue_date: new Date().toISOString(),
    kicker: leadItem.pillar ? leadItem.pillar.toUpperCase() : "BUSINESS",
    lead_item: leadItem,
    rails: {
      culture: cultureRail,
      business: businessRail,
      social: socialRail,
    },
  };
}

export async function getArticles(
  limit = 150,
  filterPillar?: string,
  filterPlatform?: string
) {
  // Automatically runs a daily RSS pull if today's date hasn't been synced yet (or >4h stale)
  let liveItems: any[] = [];
  try {
    const synced = await syncDailyRssFeeds({ mode: "daily-auto" });
    liveItems = synced.items || [];
  } catch (err) {
    console.warn("[ADN DB] Daily RSS sync warning:", err);
  }

  let baseList: any[] = [];

  if (isSupabaseReachable()) {
    try {
      let query = adnDb
        .from("adn_items")
        .select("*")
        .order("freshness", { ascending: false })
        .limit(limit);

      if (filterPillar && filterPillar !== "All") {
        query = query.eq("pillar", filterPillar.toLowerCase());
      }
      if (filterPlatform && filterPlatform !== "All") {
        query = query.eq("platform", filterPlatform.toLowerCase());
      }

      const { data, error } = await withTimeout(query, 1500);

      if (!error && Array.isArray(data) && data.length > 0) {
        baseList = data;
      }
    } catch {
      global.__adn_supabase_backoff_until = Date.now() + 5 * 60 * 1000;
    }
  }

  if (baseList.length === 0) {
    baseList = loadSeedItems();
  }

  // Deduplicate live daily RSS items + persisted base items by canonical URL and title
  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();
  const combined: any[] = [];
  const cap = Math.max(limit + 40, 180);

  const pushUnique = (item: any) => {
    if (combined.length >= cap) return;
    const rawUrl = item.url || item.originalUrl || "";
    const urlKey = rawUrl ? normalizeCanonicalUrl(rawUrl) : "";
    const titleKey = (item.title || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    if (!titleKey) return;
    if ((urlKey && seenUrls.has(urlKey)) || seenTitles.has(titleKey)) return;
    if (urlKey) seenUrls.add(urlKey);
    seenTitles.add(titleKey);

    combined.push({
      ...item,
      dek: stripRssBoilerplate(item.dek || item.summary || ""),
      why_it_matters: stripRssBoilerplate(
        item.why_it_matters || item.takeaway || ""
      ),
      image_url: resolveArticleImage(
        item.image_url,
        item.category || item.pillar
      ),
    });
  };

  for (const item of liveItems) pushUnique(item);
  for (const item of baseList) pushUnique(item);

  let normalized = excludeQuarantined(combined);

  // Sort strictly newest-first by valid publisher date so fresh daily RSS leads the page
  normalized.sort((a, b) => getValidDateMs(b) - getValidDateMs(a));

  if (filterPillar && filterPillar !== "All") {
    normalized = normalized.filter(
      (i) => i.pillar?.toLowerCase() === filterPillar.toLowerCase()
    );
  }

  if (filterPlatform && filterPlatform !== "All") {
    normalized = normalized.filter(
      (i) => i.platform?.toLowerCase() === filterPlatform.toLowerCase()
    );
  }

  return normalized.slice(0, limit);
}

export async function getNewsroomForUser(userId: string) {
  const articles = await getArticles(24);
  const seedItems = articles.length > 0 ? articles : loadSeedItems();

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    try {
      const { data, error } = await adnDb
        .from("adn_newsrooms")
        .select("*")
        .eq("user_id", userId)
        .order("created_for_date", { ascending: false })
        .limit(1)
        .single();

      if (data && !error) {
        return data;
      }
    } catch (err) {
      console.warn("[ADN DB] Supabase getNewsroomForUser fallback:", err);
    }
  }

  const topItems = seedItems.slice(0, 12);
  return {
    id: `newsroom-${userId}`,
    user_id: userId,
    created_for_date: new Date().toISOString(),
    headline: "Your Daily Personalized Artist Intelligence",
    summary:
      "Curated dispatches spanning catalog monetization, DSP release algorithms, and touring opportunities.",
    top_items: topItems,
    genre_focus: "Independent / All Genres",
    city_focus: "Global / Digital",
  };
}
