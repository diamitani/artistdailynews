import { db } from "@/lib/db";
import { getArticles } from "@/lib/adn-db";
import type { Article, CategoryType } from "@/lib/types";

// The front page lists stories from the live wire (adn-db), which the article
// store (db) does not always hold. Look in both so front-page links resolve.
export async function findArticle(slug: string): Promise<Article | null> {
  const stored = await db.articles.getBySlug(slug);
  if (stored) return stored;

  const item = (await getArticles(150)).find((i: any) => (i.slug || i.id) === slug) as any;
  if (!item) return null;

  return {
    id: item.id || slug,
    title: item.title,
    slug,
    summary: (item.dek || item.summary || item.why_it_matters || "").slice(0, 260),
    bullets: (item.bullets || []).slice(0, 3),
    takeaway: (item.takeaway || item.why_it_matters || "").slice(0, 220),
    category:
      (item.category as CategoryType) ||
      (item.pillar === "business" ? "financial" : item.pillar === "culture" ? "streaming" : "tech-ai"),
    sourceName: item.source_name || item.platform || "Industry Wire",
    sourceUrl: item.url || "",
    originalUrl: item.url || "",
    imageUrl: item.image_url || "",
    publishedAt: item.freshness || item.published_at || "",
    readTimeMinutes: item.read_time_minutes || 3,
    tags: (item.tags || [item.pillar || "Music"]).slice(0, 3),
  } as Article;
}
