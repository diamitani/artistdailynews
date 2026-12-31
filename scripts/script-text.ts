// Text rules for the daily video: only complete sentences are spoken or shown.
const ABBREVIATION = /(?:\b(?:Jan|Feb|Mar|Apr|Aug|Sept|Sep|Oct|Nov|Dec|Mr|Mrs|Ms|Dr|Jr|Sr|St|Mt|vs|No|Inc|Co|Ltd|Corp|Gov|Sen|Rep|Gen|Lt|Sgt|ft|feat|etc)|\b[A-Z]|\b(?:U\.S|U\.K|a\.m|p\.m|e\.g|i\.e))\.$/;
const NOT_STORY = /photo credit|image credit|photo by|photo:|courtesy of|available to (watch|listen)|right here|click here|read more|\bsubscribe\b|\bsign up\b|^source\b/i;

export function completeSentences(text: string): string[] {
  const out: string[] = [];
  let current = "";
  for (const part of (text || "").replace(/\s+/g, " ").trim().split(/(?<=[.!?]["'\u201d\u2019)]?)\s+/)) {
    current = current ? `${current} ${part}` : part;
    if (ABBREVIATION.test(current)) continue;
    if (/[.!?]["'\u201d\u2019)]?$/.test(current) && !/(\u2026|\.\.\.)["'\u201d\u2019)]?$/.test(current)) out.push(current);
    current = "";
  }
  return out;
}

/** The article's opening sentence, or "" when it is cut off, too long or not story text. */
export function leadSentence(...texts: (string | undefined)[]): string {
  for (const text of texts) {
    const first = completeSentences(text || "")[0];
    if (!first) continue;
    const words = first.split(" ").length;
    if (words >= 6 && words <= 40 && !NOT_STORY.test(first)) return first;
  }
  return "";
}

export function isCutHeadline(title: string): boolean {
  return /(\u2026|\.\.\.)\s*$/.test(title || "");
}

/** Deaths, arrests and violence stay on the site but out of the social video. */
export function isOffBrandForSocial(title: string): boolean {
  return /\b(dies|died|death|dead|passed away|passes(?=\s*$)|obituary|arrest\w*|shooting|sexual|assault\w*|abuse|domestic violence)\b/i.test(title || "");
}

export const MAX_STORY_AGE_HOURS = 48;

export function isFresh(publishedAt: string | undefined, now = Date.now()): boolean {
  const t = publishedAt ? Date.parse(publishedAt) : NaN;
  return Number.isFinite(t) && now - t <= MAX_STORY_AGE_HOURS * 3600_000 && t - now <= 12 * 3600_000;
}

/** Wrap every word (never truncate), shrinking the font until the lines fit. */
export function fitText(text: string, widthPx: number, sizes: number[], maxLines: number, charWidth = 0.52): { size: number; lines: string[] } {
  const words = (text || "").replace(/\s+/g, " ").trim().split(" ");
  let result = { size: sizes[0], lines: [] as string[] };
  for (const size of sizes) {
    const max = Math.floor(widthPx / (size * charWidth));
    const lines: string[] = [];
    let line = "";
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (next.length <= max || !line) line = next;
      else { lines.push(line); line = w; }
    }
    if (line) lines.push(line);
    result = { size, lines };
    if (lines.length <= maxLines) break;
  }
  return result;
}
