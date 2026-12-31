import { createHash } from "crypto";
import { XMLParser } from "fast-xml-parser";
import { Article, CategoryType, FeedSource } from "./types";
import { slugify } from "./utils";
import { getEditorialFallbackImage } from "./editorial-images";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  trimValues: true,
  processEntities: false,
  htmlEntities: true,
  cdataPropName: "__cdata",
});

const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "fbclid",
  "gclid",
  "gclsrc",
  "mc_cid",
  "mc_eid",
  "igshid",
  "ref",
  "output",
]);

export function normalizeCanonicalUrl(raw: string): string {
  try {
    const u = new URL(raw.trim());
    u.hash = "";
    for (const p of [...u.searchParams.keys()]) {
      if (TRACKING_PARAMS.has(p.toLowerCase())) u.searchParams.delete(p);
    }
    u.hostname = u.hostname.toLowerCase();
    return u.toString().replace(/\/$/, "");
  } catch {
    return raw.trim().toLowerCase().replace(/\/$/, "");
  }
}

export async function fetchAndParseFeed(source: FeedSource, timeoutMs = 9000): Promise<Article[]> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const response = await fetch(source.url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; ArtistDailyNews/2.0; +https://artistdailynews.com)",
        Accept: "application/rss+xml, application/xml, text/xml, application/atom+xml, */*",
      },
      cache: "no-store",
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      console.warn(`[RSS Ingest] HTTP ${response.status} from ${source.name}`);
      return [];
    }

    const xmlText = await response.text();
    const parsed = parser.parse(xmlText);

    let rawItems: any[] = [];

    if (parsed?.rss?.channel?.item) {
      const items = parsed.rss.channel.item;
      rawItems = Array.isArray(items) ? items : [items];
    } else if (parsed?.feed?.entry) {
      const entries = parsed.feed.entry;
      rawItems = Array.isArray(entries) ? entries : [entries];
    } else if (parsed?.["rdf:RDF"]?.item) {
      const items = parsed["rdf:RDF"].item;
      rawItems = Array.isArray(items) ? items : [items];
    }

    const articles: Article[] = [];

    for (const item of rawItems) {
      const rawTitle = extractText(item.title) || "";
      const title = cleanHtml(rawTitle);
      if (!title || title.length < 6) continue;

      const rawLink = extractLink(item) || source.website;
      if (!/^https?:\/\//i.test(rawLink)) continue;
      const canonical = normalizeCanonicalUrl(rawLink);

      // TRUST RULE: preserve publisher timestamp verbatim; never substitute "now".
      const rawPubDate =
        item.pubDate ||
        item.published ||
        item.updated ||
        item["dc:date"] ||
        "";
      const sourcePublishedAt = isValidDate(rawPubDate)
        ? new Date(rawPubDate).toISOString()
        : "";

      const rawContent =
        extractText(item["content:encoded"]) ||
        extractText(item.content) ||
        extractText(item.description) ||
        extractText(item.summary) ||
        "";

      const cleanedBody = stripRssBoilerplate(cleanHtml(rawContent));
      const cleanedSnippet = trimAtWordBoundary(cleanedBody, 300);
      const imageUrl =
        extractImage(item, rawContent) || getEditorialFallbackImage(source.category);

      const urlHash = createHash("sha1").update(canonical).digest("hex");
      const id = `art-${urlHash.slice(0, 16)}`;
      const slug = `${slugify(title).slice(0, 65)}-${urlHash.slice(0, 5)}`;

      const rawAuthor =
        extractText(item.author) ||
        extractText(item["dc:creator"]) ||
        `${source.name} Editorial`;
      const author = cleanHtml(rawAuthor) || `${source.name} Newsdesk`;

      const takeaway = buildHonestTakeaway(cleanedSnippet, source.name);
      const bullets = buildHonestBullets(cleanedSnippet, source.name);

      articles.push({
        id,
        title,
        slug,
        summary:
          cleanedSnippet ||
          `Reported by ${source.name}. Read the original dispatch for full reporting.`,
        bullets,
        takeaway,
        category: source.category,
        sourceName: source.name,
        sourceUrl: source.website,
        originalUrl: canonical,
        imageUrl,
        publishedAt: sourcePublishedAt || "",
        sourcePublishedAt: sourcePublishedAt || "",
        ingestedAt: new Date().toISOString(),
        editorialStatus: "published",
        readTimeMinutes: Math.max(
          2,
          Math.min(8, Math.ceil((cleanedBody.split(/\s+/).length || 120) / 180))
        ),
        isBreaking:
          title.toLowerCase().includes("breaking") ||
          title.toLowerCase().includes("urgent"),
        tags: [source.name, source.category, "Music Business"],
        content: cleanedBody || cleanedSnippet,
        author,
      });
    }

    return articles;
  } catch (error) {
    console.warn(`[RSS Parser] Skipped ${source.name}:`, (error as Error)?.message || error);
    return [];
  }
}

function extractText(val: any): string {
  if (!val) return "";
  if (typeof val === "string") return val;
  if (val.__cdata) return val.__cdata;
  if (val["#text"]) return val["#text"];
  if (val.name) return String(val.name);
  return String(val);
}

function extractLink(item: any): string {
  if (typeof item.link === "string") return item.link;
  if (item.link?.["@_href"]) return item.link["@_href"];
  if (Array.isArray(item.link)) {
    const alternate = item.link.find(
      (l: any) => l["@_rel"] === "alternate" || !l["@_rel"]
    );
    if (alternate?.["@_href"]) return alternate["@_href"];
    if (item.link[0]?.["@_href"]) return item.link[0]["@_href"];
  }
  if (item.guid && typeof item.guid === "string" && item.guid.startsWith("http")) {
    return item.guid;
  }
  if (item.guid?.["#text"] && item.guid["#text"].startsWith("http")) {
    return item.guid["#text"];
  }
  return "";
}

function extractImage(item: any, rawContent: string): string | null {
  if (item["media:content"]?.["@_url"]) return item["media:content"]["@_url"];
  if (Array.isArray(item["media:content"]) && item["media:content"][0]?.["@_url"]) {
    return item["media:content"][0]["@_url"];
  }
  if (
    item.enclosure?.["@_url"] &&
    (item.enclosure["@_type"]?.includes("image") || !item.enclosure["@_type"])
  ) {
    return item.enclosure["@_url"];
  }
  if (item["media:thumbnail"]?.["@_url"]) return item["media:thumbnail"]["@_url"];
  if (Array.isArray(item["media:thumbnail"]) && item["media:thumbnail"][0]?.["@_url"]) {
    return item["media:thumbnail"][0]["@_url"];
  }
  const imgMatch = rawContent.match(/<img[^>]+src=["']([^"'>]+)["']/i);
  if (
    imgMatch &&
    imgMatch[1] &&
    /^https?:\/\//i.test(imgMatch[1]) &&
    !imgMatch[1].includes("doubleclick") &&
    !imgMatch[1].includes("feedburner") &&
    !imgMatch[1].includes("gravatar") &&
    !imgMatch[1].includes("tracking") &&
    !imgMatch[1].includes("pixel")
  ) {
    return imgMatch[1];
  }
  return null;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    );
}

export function stripRssBoilerplate(text: string): string {
  return text
    .replace(/The post\s+.+?\s+appeared first on\s+.+?\.?$/i, "")
    .replace(/\[\s*(\.\.\.|…)\s*\]/g, "…")
    .replace(/Please click here.*$/i, "")
    .replace(/Please clic.*$/i, "")
    .replace(/Read more\s*→?\s*$/i, "")
    .replace(/Continue reading.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function trimAtWordBoundary(text: string, maxLen: number): string {
  if (!text || text.length <= maxLen) return text;
  const sliced = text.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(" ");
  const clean = lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${clean.replace(/[,;:\-\s]+$/, "")}…`;
}

function cleanHtml(htmlStr: any): string {
  if (!htmlStr) return "";
  const str =
    typeof htmlStr === "object"
      ? htmlStr["#text"] || htmlStr.__cdata || ""
      : String(htmlStr);
  return decodeHtmlEntities(str)
    // Photo captions and credits are not article text.
    .replace(/<figcaption[\s\S]*?<\/figcaption>/gi, " ")
    .replace(/<(p|div|span)[^>]*class="[^"]*(wp-caption-text|caption|credit)[^"]*"[^>]*>[\s\S]*?<\/\1>/gi, " ")
    // Some feeds (Digital Music News) put a bare "Photo Credit: Name" line above the story.
    .replace(/(?:photo|image) credit:[^<\n]*/gi, " ")
    .replace(/<[^>]*>?/gm, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&ldquo;/g, '"')
    .replace(/&rdquo;/g, '"')
    .replace(/&lsquo;/g, "'")
    .replace(/&rsquo;/g, "'")
    .replace(/&hellip;/g, "…")
    .replace(/\s+/g, " ")
    .trim();
}

function isValidDate(d: any): boolean {
  if (!d) return false;
  const time = new Date(d).getTime();
  return !isNaN(time);
}

function buildHonestTakeaway(snippet: string, sourceName: string): string {
  if (snippet) {
    const first = snippet.split(/(?<=[.!?])\s/)[0] || snippet;
    return trimAtWordBoundary(first, 210);
  }
  return `Reported by ${sourceName}. Open the canonical source for the full report.`;
}

function buildHonestBullets(snippet: string, sourceName: string): string[] {
  const bullets: string[] = [];
  if (snippet) {
    const sentences = snippet
      .split(/(?<=[.!?])\s/)
      .map((s) => s.trim())
      .filter((s) => s.length > 24);
    for (const s of sentences.slice(0, 3)) {
      bullets.push(trimAtWordBoundary(s, 190));
    }
  }
  if (bullets.length === 0) {
    bullets.push(`Original reporting filed by ${sourceName}.`);
  }
  return bullets;
}
