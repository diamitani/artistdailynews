import * as fs from "fs";
import * as path from "path";
import { execFileSync } from "child_process";
import sharp, { type OverlayOptions } from "sharp";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { syncDailyRssFeeds, getChicagoDateKey } from "../src/lib/rss-sync";
import { stripRssBoilerplate } from "../src/lib/rss-parser";
import { Article } from "../src/lib/types";
import { fitText, isCutHeadline, isFresh, isOffBrandForSocial, leadSentence } from "./script-text";
import RAW_SEED_ITEMS from "../src/data/adn_items.json";

interface BroadcastScene {
  id: string;
  kind: "intro" | "story" | "outro";
  kicker: string;
  headline: string;
  subline: string;
  sourceName: string;
  sourceUrl?: string;
  publishedAt?: string;
  slug?: string;
  narration: string;
  imagePath: string;
  storyIndex?: number;
  totalStories?: number;
}

export interface DailyVideoManifest {
  episodeId: string;
  dateKey: string;
  displayDate: string;
  title: string;
  dek: string;
  videoUrl: string;
  verticalVideoUrl: string;
  archiveUrl: string;
  posterUrl: string;
  durationSeconds: number;
  durationFormatted: string;
  aspectRatio: "16:9";
  resolution: "1920x1080";
  voiceEngine: string;
  scriptEngine: string;
  generatedAt: string;
  chapters: {
    id: string;
    label: string;
    headline: string;
    sourceName: string;
    publishedAt?: string;
    sourceUrl?: string;
    slug?: string;
    startSeconds: number;
    endSeconds: number;
    narration: string;
  }[];
}

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, "public");
const VIDEOS_DIR = path.join(PUBLIC_DIR, "videos");
const WORK_DIR = path.join("/tmp", "adn-daily-video-build");
const MANIFEST_PATH = path.join(ROOT, "src", "data", "daily-video.json");

const EDITORIAL_BG_POOL = [
  path.join(PUBLIC_DIR, "images", "editorial", "studio-lead.jpg"),
  path.join(PUBLIC_DIR, "images", "editorial", "live-stage.jpg"),
  path.join(PUBLIC_DIR, "images", "editorial", "vinyl-pressing.jpg"),
  path.join(PUBLIC_DIR, "images", "editorial", "synth-desk.jpg"),
];

const LOGO_PATH = fs.existsSync(path.join(PUBLIC_DIR, "artispreneur-logo-knockout.png"))
  ? path.join(PUBLIC_DIR, "artispreneur-logo-knockout.png")
  : path.join(PUBLIC_DIR, "artispreneur-logo.png");

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function escapeXml(str: string): string {
  return (str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const NUMBER_WORDS = ["No", "One", "Two", "Three", "Four"];

function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

function getAudioDuration(filePath: string): number {
  const out = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath,
    ],
    { encoding: "utf8" }
  ).trim();
  const dur = parseFloat(out);
  return isNaN(dur) ? 6.0 : dur;
}

const TRADE_SOURCES = new Set([
  "music business worldwide",
  "billboard pro",
  "digital music news",
  "musicrow magazine",
  "bandcamp daily",
  "diy musician",
  "musictech",
  "sound on sound",
  "pitchfork",
  "stereogum",
  "hypebot",
  "music ally",
  "resident advisor",
  "rolling stone music",
  "nme",
  "spin magazine",
  "variety music",
]);

const NOISE_PATTERNS = [
  /product-recommendations/i,
  /\bwhere to watch\b/i,
  /\bwatch .* online\b/i,
  /\bsaturday night live\b|\bsnl\b/i,
  /\brosie o['’]donnell\b/i,
  /\ball products and services featured\b/i,
  /\bbox office\b|\bnetflix\b|\bhulu\b|\bdisney\+\b/i,
  /\bamazon deal\b|\bshop now\b|\bgift guide\b/i,
  /\bmovie review\b|\btv recap\b/i,
  /\bmurdered\b|\bracist remarks\b/i,
  // Evergreen publisher pages (calendars, house announcements) are not news.
  /\bevents? calendar\b/i,
  /\bas part of our continuing efforts\b/i,
];

const MUSIC_SIGNAL_PATTERN =
  /\b(music|album|song|single|tour|festival|streaming|spotify|apple music|bandcamp|royalt|catalog|label|record|vinyl|grammy|chart|billboard|concert|venue|producer|artist|band|singer|rapper|dj|publishing|sync|indie|release|live|stage|synth|guitar|studio|audio|podcast|ticket|sound|gig)\b/i;

function scoreMusicBroadcastStory(art: Article): number {
  const haystack = `${art.title} ${art.summary} ${art.originalUrl || art.sourceUrl || ""}`;
  for (const noise of NOISE_PATTERNS) {
    if (noise.test(haystack)) return -100;
  }

  let score = 0;
  const src = (art.sourceName || "").toLowerCase();
  if (TRADE_SOURCES.has(src)) score += 35;
  if (
    src.includes("music business") ||
    src.includes("billboard pro") ||
    src.includes("digital music") ||
    src.includes("bandcamp") ||
    src.includes("musictech") ||
    src.includes("musicrow") ||
    src.includes("diy musician")
  ) {
    score += 25;
  }

  if (["financial", "streaming", "legal", "tech-ai"].includes(art.category)) {
    score += 18;
  }

  const matches = haystack.match(new RegExp(MUSIC_SIGNAL_PATTERN.source, "gi"));
  if (matches) score += Math.min(30, matches.length * 6);

  const cleanSummary = stripRssBoilerplate(art.summary || "");
  if (cleanSummary.length >= 40 && !/independently chosen by editors/i.test(cleanSummary)) {
    score += 12;
  }

  if (art.title.length >= 24 && art.title.length <= 105) {
    score += 8;
  }

  return score;
}

/**
 * Select 4 diverse, high-signal daily music-industry stories from freshly pulled RSS feeds.
 */
async function loadTopDailyStories(): Promise<Article[]> {
  console.log("[ADN Video] Pulling latest daily RSS feeds...");
  const synced = await syncDailyRssFeeds({ force: true, mode: "cron", maxFeeds: 22 });
  let pool: Article[] = synced.articles || [];

  if (pool.length < 4 && Array.isArray(RAW_SEED_ITEMS)) {
    const fallback: Article[] = (RAW_SEED_ITEMS as any[]).slice(0, 20).map((item, idx) => ({
      id: item.id || `seed-${idx}`,
      title: item.title,
      slug: item.slug || item.id || `story-${idx}`,
      summary: stripRssBoilerplate(item.dek || item.why_it_matters || ""),
      bullets: item.bullets || [],
      takeaway: stripRssBoilerplate(item.why_it_matters || item.dek || ""),
      category: item.category || "financial",
      sourceName: item.source_name || "Industry Wire",
      sourceUrl: item.source_url || item.url || "",
      originalUrl: item.url || "",
      imageUrl: item.image_url || "",
      publishedAt: item.freshness || "",
      readTimeMinutes: item.read_time_minutes || 3,
      tags: item.tags || [],
    }));
    pool = [...pool, ...fallback];
  }

  // Yesterday's stories do not run again.
  let ranBefore = new Set<string>();
  try {
    const last = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
    if (last.dateKey !== getChicagoDateKey()) {
      ranBefore = new Set((last.chapters || []).map((c: { sourceUrl?: string }) => c.sourceUrl).filter(Boolean));
    }
  } catch {
    // no previous episode
  }

  // Score by music-business relevance while keeping fresh items high
  const ranked = pool
    .map((art, idx) => ({
      art,
      score: scoreMusicBroadcastStory(art) + Math.max(0, 20 - Math.floor(idx / 3)),
    }))
    .filter((entry) => entry.score > 0 && entry.art.title && entry.art.title.length >= 18)
    // Stale or undated items never make the broadcast, even if that means fewer stories.
    .filter((entry) => isFresh(entry.art.publishedAt) && !isCutHeadline(entry.art.title))
    // The video is also the brand's social post: same topics the social agent avoids.
    .filter((entry) => !isOffBrandForSocial(entry.art.title))
    .filter((entry) => !ranBefore.has(entry.art.originalUrl || entry.art.sourceUrl))
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.art);

  // Pick 4 stories from distinct publishers for editorial breadth
  const selected: Article[] = [];
  const usedSources = new Set<string>();

  for (const art of ranked) {
    if (selected.length >= 4) break;
    const src = (art.sourceName || "").toLowerCase();
    if (!usedSources.has(src)) {
      usedSources.add(src);
      selected.push(art);
    }
  }
  for (const art of ranked) {
    if (selected.length >= 4) break;
    if (!selected.some((s) => s.id === art.id)) {
      selected.push(art);
    }
  }

  console.log(
    `[ADN Video] Selected ${selected.length} high-signal music stories from ${synced.status.feedsSucceeded}/${synced.status.feedsAttempted} live RSS feeds:`
  );
  selected.forEach((s, i) => console.log(`   ${i + 1}. [${s.sourceName}] ${s.title}`));
  if (!selected.length) throw new Error("No stories from the last 48 hours; keeping yesterday's video");
  return selected.slice(0, 4);
}

/**
 * Generates a tight ~60-second broadcast news anchor script via Vercel AI Gateway
 * (`AI_GATEWAY_API_KEY`), with a clean editorial fallback when running without a key.
 */
async function buildBroadcastScript(
  stories: Article[],
  displayDate: string
): Promise<{
  scriptEngine: string;
  introNarration: string;
  outroNarration: string;
  storyScripts: { kicker: string; headline: string; subline: string; narration: string }[];
}> {
  const gatewayKey =
    process.env.AI_GATEWAY_API_KEY ||
    process.env.VERCEL_AI_GATEWAY_API_KEY ||
    process.env.OPENAI_API_KEY;
  const gatewayBase = (
    process.env.VERCEL_AI_GATEWAY_URL ||
    (process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_AI_GATEWAY_API_KEY
      ? "https://ai-gateway.vercel.sh/v1"
      : "https://api.openai.com/v1")
  ).replace(/\/$/, "");
  const model =
    process.env.ADN_VIDEO_MODEL ||
    (gatewayBase.includes("ai-gateway.vercel.sh") ? "openai/gpt-4o-mini" : "gpt-4o-mini");

  if (gatewayKey) {
    try {
      console.log(`[ADN Video] Scripting 60s broadcast via Vercel AI Gateway (${model})...`);
      const storyPayload = stories.map((s, i) => ({
        index: i + 1,
        source: s.sourceName,
        category: s.category,
        title: s.title,
        summary: s.summary,
      }));

      const res = await fetch(`${gatewayBase}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${gatewayKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "You are the executive broadcast producer for Artist Daily News (powered by Artispreneur), a crisp, authoritative daily 60-second music-business news briefing for independent artists, managers, and labels. Tone: Monocle Radio meets Bloomberg Music Desk. Warm, human, punchy, zero fluff, zero cliches. Total spoken word count across ALL narration fields combined MUST be 135 to 150 words so the finished video runs right around 60 seconds. Return strict JSON.",
            },
            {
              role: "user",
              content: JSON.stringify({
                date: displayDate,
                instructions:
                  "Write a 60-second landscape news broadcast covering these 4 real stories. Return JSON with keys: introNarration (14-18 words), storyScripts (array of 4 objects: { kicker (2-3 uppercase words), headline (max 78 chars crisp broadcast headline), subline (max 110 chars takeaway for indie artists), narration (23-27 spoken words citing the publisher naturally) }), outroNarration (13-16 words ending with 'Art means business.').",
                stories: storyPayload,
              }),
            },
          ],
        }),
      });

      if (res.ok) {
        const json = await res.json();
        const content = json?.choices?.[0]?.message?.content;
        if (content) {
          const parsed = JSON.parse(content);
          if (
            parsed.introNarration &&
            Array.isArray(parsed.storyScripts) &&
            parsed.storyScripts.length === stories.length &&
            parsed.outroNarration
          ) {
            return {
              scriptEngine: `Vercel AI Gateway (${model})`,
              introNarration: parsed.introNarration,
              outroNarration: parsed.outroNarration,
              storyScripts: parsed.storyScripts,
            };
          }
        }
      } else {
        const errTxt = await res.text();
        console.warn(`[ADN Video] AI Gateway responded ${res.status}: ${errTxt.slice(0, 180)}`);
      }
    } catch (err) {
      console.warn("[ADN Video] AI Gateway fallback triggered:", (err as Error)?.message);
    }
  } else {
    console.log(
      "[ADN Video] AI_GATEWAY_API_KEY not set in current shell — using deterministic editorial anchor composer (set AI_GATEWAY_API_KEY to route through Vercel AI Gateway)."
    );
  }

  // Crisp, radio-paced broadcast fallback directly from today's live RSS reporting (~145 words total ≈ 60s)
  const kickerMap: Record<string, string> = {
    financial: "INDUSTRY & DEALS",
    legal: "RIGHTS & POLICY",
    streaming: "STREAMING DESK",
    marketing: "CULTURE & TOURING",
    "tech-ai": "STUDIO & TECH",
    social: "ARTIST CULTURE",
    tutorials: "CREATOR PLAYBOOK",
    podcasts: "AUDIO BRIEF",
    opportunities: "OPPORTUNITIES",
  };

  const leadTransitions = ["Leading today's brief,", "Next on the wire,", "On the release desk,"]
    .slice(0, Math.max(1, stories.length - 1));
  if (stories.length > 1) leadTransitions[stories.length - 1] = "Finally today,";

  const shortDate = displayDate.replace(/^[A-Za-z]+,\s*/, "").replace(/,\s*\d{4}$/, "");

  const storyScripts = stories.map((story, idx) => {
    const cleanTitle = story.title.replace(/\s+/g, " ").trim();
    const spoken = /[.!?]["'\u201d\u2019)]?$/.test(cleanTitle) ? cleanTitle : `${cleanTitle}.`;
    const detail = leadSentence(
      stripRssBoilerplate(story.content || ""),
      stripRssBoilerplate(story.summary || "")
    );

    return {
      kicker: kickerMap[story.category] || "MUSIC BUSINESS",
      headline: cleanTitle,
      subline: detail || `Reported by ${story.sourceName}.`,
      narration: `${leadTransitions[idx]} ${story.sourceName} reports. ${spoken}${detail ? ` ${detail}` : ""}`,
    };
  });

  return {
    scriptEngine: "Editorial Broadcast Composer (RSS Direct — ready for AI_GATEWAY_API_KEY)",
    introNarration: `Good morning. This is Artist Daily News for ${shortDate}. ${NUMBER_WORDS[stories.length]} ${stories.length === 1 ? "story" : "stories"} shaping independent music, powered by Artispreneur.`,
    outroNarration:
      "Read every source-linked briefing at Artist Daily News dot com. Powered by Artispreneur. Art means business.",
    storyScripts,
  };
}

function cleanSpokenText(raw: string): string {
  return (raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s*[\u2013\u2014]\s*/g, ", ")
    .replace(/&/g, " and ")
    .replace(/\bDMN\b/g, "D M N")
    .replace(/[<>]/g, " ")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, ".")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Generates human-sounding neural voiceover audio for a scene.
 * Prefers OpenAI / AI Gateway TTS when configured, seamlessly using Microsoft Edge Neural TTS
 * (en-US-AndrewMultilingualNeural) for broadcast-grade human speech.
 */
async function synthesizeSpeech(
  rawText: string,
  outMp3Path: string,
  firstVoice = 0
): Promise<{ engine: string; duration: number }> {
  const text = cleanSpokenText(rawText);
  const openAiKey = process.env.OPENAI_API_KEY;
  if (openAiKey && firstVoice === 0) {
    try {
      const res = await fetch("https://api.openai.com/v1/audio/speech", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openAiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "tts-1-hd",
          voice: "onyx",
          input: text,
          speed: 1.04,
        }),
      });
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        fs.writeFileSync(outMp3Path, buf);
        return { engine: "OpenAI Neural HD (onyx)", duration: getAudioDuration(outMp3Path) };
      }
    } catch (err) {
      console.warn("[ADN Video] OpenAI TTS fallback:", (err as Error)?.message);
    }
  }

  // High-fidelity Microsoft Neural Broadcast Anchor Voice (en-US-AndrewMultilingualNeural)
  const voices = ["en-US-AndrewMultilingualNeural", "en-US-BrianMultilingualNeural", "en-US-GuyNeural"];
  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt++) {
    const voice = voices[(attempt + firstVoice) % voices.length];
    try {
      const tts = new MsEdgeTTS();
      await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
      const tmpFolder = path.join(WORK_DIR, `tts_${path.basename(outMp3Path, ".mp3")}_${attempt}`);
      ensureDir(tmpFolder);
      const { audioFilePath } = await tts.toFile(tmpFolder, text, {
        rate: "+8%",
        pitch: "-1Hz",
      });
      fs.copyFileSync(audioFilePath, outMp3Path);
      const duration = getAudioDuration(outMp3Path);
      if (duration > 0.5) {
        return {
          engine: `Neural Anchor Voice (${voice})`,
          duration,
        };
      }
    } catch (err) {
      lastError = err;
      console.warn(`[ADN Video] Neural TTS attempt ${attempt + 1} (${voice}) retry:`, (err as Error)?.message);
      await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Failed to synthesize voiceover audio");
}

/**
 * Voice one segment, listen to it, and redo only that segment if it does not say the
 * script. Two retries, then the whole episode is held (nothing is published).
 */
async function synthesizeCheckedSpeech(id: string, text: string, outMp3Path: string) {
  let problem = "";
  for (let attempt = 0; attempt <= 2; attempt++) {
    const res = await synthesizeSpeech(text, outMp3Path, attempt);
    const scriptPath = outMp3Path.replace(/\.mp3$/, ".txt");
    fs.writeFileSync(scriptPath, cleanSpokenText(text), "utf8");
    try {
      execFileSync("python3", [path.join(ROOT, "scripts", "video_checks.py"), "audio", outMp3Path, scriptPath], { stdio: "pipe" });
      return res;
    } catch (err) {
      const e = err as { stdout?: Buffer; stderr?: Buffer };
      problem = `${e.stdout || ""}${e.stderr || ""}`.trim();
      console.warn(`[ADN Video] ${id} attempt ${attempt + 1} failed its audio check:\n${problem}`);
    }
  }
  throw new Error(`HELD: ${id} failed its audio check 3 times.\n${problem}`);
}

/**
 * Resolve or download a high-res image for the scene backdrop.
 */
async function resolveSceneBackdrop(imageUrl: string | undefined, fallbackIdx: number): Promise<string> {
  const fallback = EDITORIAL_BG_POOL[fallbackIdx % EDITORIAL_BG_POOL.length];
  if (!imageUrl || imageUrl.startsWith("/")) {
    const localCandidate = imageUrl ? path.join(PUBLIC_DIR, imageUrl.replace(/^\//, "")) : "";
    return localCandidate && fs.existsSync(localCandidate) ? localCandidate : fallback;
  }
  if (/^https?:\/\//i.test(imageUrl) && !imageUrl.includes("unsplash.com")) {
    try {
      const res = await fetch(imageUrl, {
        signal: AbortSignal.timeout(6000),
        headers: { "User-Agent": "ArtistDailyNews/2.0" },
      });
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        const meta = await sharp(buf).metadata();
        if ((meta.width || 0) >= 640 && (meta.height || 0) >= 360) {
          const dest = path.join(WORK_DIR, `bg_${fallbackIdx}.jpg`);
          await sharp(buf).jpeg({ quality: 90 }).toFile(dest);
          return dest;
        }
      }
    } catch {
      // fall through cleanly to generated editorial photography
    }
  }
  return fallback;
}

/**
 * Composites a crisp 1920x1080 landscape broadcast frame with Artispreneur branding,
 * editorial typography, lower-third framing, and chapter progress bar.
 */
async function renderSceneFrame(
  scene: BroadcastScene,
  sceneIdx: number,
  totalScenes: number,
  displayDate: string,
  outPngPath: string
) {
  const W = 1920;
  const H = 1080;

  // Prepare editorial background image (full-bleed 1920x1080 with subtle film grading)
  const bgBuffer = await sharp(scene.imagePath)
    .resize(W, H, { fit: "cover", position: "center" })
    .modulate({ brightness: 0.72, saturation: 0.85 })
    .toBuffer();

  // Prepare Artispreneur brand logo mark
  const logoSize = scene.kind === "intro" || scene.kind === "outro" ? 88 : 54;
  const logoBuf = fs.existsSync(LOGO_PATH)
    ? await sharp(LOGO_PATH)
        .resize(logoSize, logoSize, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer()
    : null;

  const progressRatio = (sceneIdx + 1) / totalScenes;
  const progressWidth = Math.round(W * progressRatio);

  let overlaySvg = "";

  if (scene.kind === "intro") {
    const titleLines = fitText(scene.headline, 1100, [34], 2).lines;
    overlaySvg = `
    <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="scrim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0E0E0D" stop-opacity="0.90" />
          <stop offset="55%" stop-color="#141413" stop-opacity="0.72" />
          <stop offset="100%" stop-color="#0E0E0D" stop-opacity="0.88" />
        </linearGradient>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#scrim)" />

      <!-- Top Crimson Editorial Rule -->
      <rect x="0" y="0" width="${W}" height="8" fill="#C0272D" />

      <!-- Broadcast Frame Hairlines -->
      <line x1="112" y1="120" x2="${W - 112}" y2="120" stroke="#F7F4EE" stroke-opacity="0.22" stroke-width="1" />
      <line x1="112" y1="${H - 128}" x2="${W - 112}" y2="${H - 128}" stroke="#F7F4EE" stroke-opacity="0.22" stroke-width="1" />

      <!-- Top Dateline -->
      <text x="112" y="92" fill="#F5C100" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="22" font-weight="700" letter-spacing="4">
        ${escapeXml(displayDate.toUpperCase())}
      </text>
      <text x="${W - 112}" y="92" text-anchor="end" fill="#F7F4EE" fill-opacity="0.72" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="20" letter-spacing="3">
        DAILY BRIEFING · 16:9 HD
      </text>

      <!-- Brand Masthead Centerpiece -->
      <text x="220" y="318" fill="#C0272D" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="22" font-weight="700" letter-spacing="5">
        POWERED BY ARTISPRENEUR
      </text>
      <text x="220" y="362" fill="#F7F4EE" fill-opacity="0.75" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="22" letter-spacing="2">
        INDEPENDENT MUSIC TRADE PRESS
      </text>

      <!-- Main Display Title -->
      <text x="112" y="510" fill="#FFFFFF" font-family="Liberation Serif, DejaVu Serif, Georgia, serif" font-size="114" font-weight="700" letter-spacing="-2">
        THE ARTIST
      </text>
      <text x="112" y="624" fill="#FFFFFF" font-family="Liberation Serif, DejaVu Serif, Georgia, serif" font-size="114" font-weight="700" letter-spacing="-2">
        DAILY NEWS
      </text>

      <!-- Crimson Accent Bar -->
      <rect x="112" y="670" width="140" height="6" fill="#C0272D" />

      <!-- Subheadline -->
      ${titleLines
        .map(
          (line, i) =>
            `<text x="112" y="${736 + i * 48}" fill="#E8E3D9" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="34" font-weight="400">${escapeXml(
              line
            )}</text>`
        )
        .join("\n")}

      <!-- Bottom Status -->
      <text x="112" y="${H - 68}" fill="#F7F4EE" fill-opacity="0.80" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="20" letter-spacing="2">
        ARTISTDAILYNEWS.COM · TODAY'S MUSIC BUSINESS STORIES
      </text>
      <text x="${W - 112}" y="${H - 68}" text-anchor="end" fill="#F5C100" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="20" font-weight="700" letter-spacing="2">
        ART MEANS BUSINESS
      </text>

      <!-- Progress Bar -->
      <rect x="0" y="${H - 8}" width="${W}" height="8" fill="#FFFFFF" fill-opacity="0.16" />
      <rect x="0" y="${H - 8}" width="${progressWidth}" height="8" fill="#C0272D" />
    </svg>`;
  } else if (scene.kind === "outro") {
    overlaySvg = `
    <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="outroScrim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0E0E0D" stop-opacity="0.90" />
          <stop offset="100%" stop-color="#141413" stop-opacity="0.94" />
        </linearGradient>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#outroScrim)" />
      <rect x="0" y="0" width="${W}" height="8" fill="#C0272D" />

      <line x1="160" y1="160" x2="${W - 160}" y2="160" stroke="#F7F4EE" stroke-opacity="0.2" stroke-width="1" />
      <line x1="160" y1="${H - 160}" x2="${W - 160}" y2="${H - 160}" stroke="#F7F4EE" stroke-opacity="0.2" stroke-width="1" />

      <text x="${W / 2}" y="420" text-anchor="middle" fill="#F5C100" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="22" font-weight="700" letter-spacing="5">
        DAILY BRIEFING COMPLETE · ${escapeXml(displayDate.toUpperCase())}
      </text>

      <text x="${W / 2}" y="535" text-anchor="middle" fill="#FFFFFF" font-family="Liberation Serif, DejaVu Serif, Georgia, serif" font-size="88" font-weight="700" letter-spacing="-1">
        ArtistDailyNews.com
      </text>

      <rect x="${W / 2 - 70}" y="576" width="140" height="5" fill="#C0272D" />

      <text x="${W / 2}" y="650" text-anchor="middle" fill="#E8E3D9" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="32">
        Read full source-linked reports, royalty calculators &amp; morning dispatches.
      </text>

      <text x="${W / 2}" y="730" text-anchor="middle" fill="#F7F4EE" fill-opacity="0.72" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="22" letter-spacing="4">
        POWERED BY ARTISPRENEUR · ART MEANS BUSINESS
      </text>

      <rect x="0" y="${H - 8}" width="${W}" height="8" fill="#C0272D" />
    </svg>`;
  } else {
    // Story Broadcast Card (Asymmetric Editorial Lower-Third + Masthead Watermark)
    const head = fitText(scene.headline, 1520, [62, 54, 48, 42], 3);
    const sub = fitText(scene.subline, 1500, [27, 25, 23], 3);
    const headlineLines = head.lines;
    const subLines = sub.lines;
    const headStep = Math.round(head.size * 1.2);
    const storyNum = String(scene.storyIndex || 1).padStart(2, "0");
    const totalNum = String(scene.totalStories || 4).padStart(2, "0");
    const headlineBaseY = 900 - headlineLines.length * headStep - subLines.length * 38;

    overlaySvg = `
    <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="storyScrim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0E0E0D" stop-opacity="0.72" />
          <stop offset="38%" stop-color="#0E0E0D" stop-opacity="0.28" />
          <stop offset="68%" stop-color="#0E0E0D" stop-opacity="0.86" />
          <stop offset="100%" stop-color="#0A0A09" stop-opacity="0.96" />
        </linearGradient>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#storyScrim)" />

      <!-- Top Broadcast Accent Bar -->
      <rect x="0" y="0" width="${W}" height="6" fill="#C0272D" />

      <!-- Top Broadcast Masthead Bug -->
      <text x="158" y="84" fill="#FFFFFF" font-family="Liberation Serif, DejaVu Serif, Georgia, serif" font-size="28" font-weight="700" letter-spacing="1">
        ARTIST DAILY NEWS
      </text>
      <text x="158" y="110" fill="#F5C100" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="14" font-weight="700" letter-spacing="3">
        POWERED BY ARTISPRENEUR · ${escapeXml(displayDate.toUpperCase())}
      </text>

      <!-- Top Right Story Counter -->
      <text x="${W - 96}" y="86" text-anchor="end" fill="#FFFFFF" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="30" font-weight="700" letter-spacing="2">
        ${storyNum} / ${totalNum}
      </text>
      <text x="${W - 96}" y="112" text-anchor="end" fill="#F7F4EE" fill-opacity="0.68" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="15" letter-spacing="2">
        DAILY BRIEFING
      </text>

      <!-- Hairline Top Divider -->
      <line x1="96" y1="136" x2="${W - 96}" y2="136" stroke="#FFFFFF" stroke-opacity="0.18" stroke-width="1" />

      <!-- Lower-Third Editorial Block -->
      <rect x="96" y="${headlineBaseY - 94}" width="260" height="36" rx="4" fill="#C0272D" />
      <text x="114" y="${headlineBaseY - 70}" fill="#FFFFFF" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="17" font-weight="700" letter-spacing="2.5">
        ${escapeXml(scene.kicker.slice(0, 22).toUpperCase())}
      </text>

      <text x="380" y="${headlineBaseY - 70}" fill="#F5C100" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="19" font-weight="700" letter-spacing="2">
        SOURCE · ${escapeXml(scene.sourceName.toUpperCase())}
      </text>

      <!-- Display Serif Headline -->
      ${headlineLines
        .map(
          (line, i) =>
            `<text x="96" y="${headlineBaseY + i * headStep}" fill="#FFFFFF" font-family="Liberation Serif, DejaVu Serif, Georgia, serif" font-size="${head.size}" font-weight="700" letter-spacing="-0.8">${escapeXml(
              line
            )}</text>`
        )
        .join("\n")}

      <!-- Hairline Separator -->
      <line x1="96" y1="${headlineBaseY + headlineLines.length * headStep - 16}" x2="${W - 96}" y2="${headlineBaseY + headlineLines.length * headStep - 16}" stroke="#F7F4EE" stroke-opacity="0.22" stroke-width="1" />

      <!-- Takeaway Subline -->
      ${subLines
        .map(
          (line, i) =>
            `<text x="96" y="${headlineBaseY + headlineLines.length * headStep + 26 + i * 38}" fill="#E6E1D6" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="${sub.size}" font-weight="400">${escapeXml(
              line
            )}</text>`
        )
        .join("\n")}

      <!-- Bottom Broadcast Footer Bar -->
      <text x="96" y="${H - 36}" fill="#F7F4EE" fill-opacity="0.7" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="16" letter-spacing="2">
        ARTISTDAILYNEWS.COM · VERIFIED SOURCE-LINKED DISPATCH
      </text>
      <text x="${W - 96}" y="${H - 36}" text-anchor="end" fill="#F5C100" font-family="JetBrains Mono, DejaVu Sans Mono, monospace" font-size="16" font-weight="700" letter-spacing="2">
        ${escapeXml(scene.sourceName.toUpperCase())}
      </text>

      <!-- Timeline Progress Bar -->
      <rect x="0" y="${H - 8}" width="${W}" height="8" fill="#FFFFFF" fill-opacity="0.16" />
      <rect x="0" y="${H - 8}" width="${progressWidth}" height="8" fill="#C0272D" />
    </svg>`;
  }

  const composites: OverlayOptions[] = [{ input: Buffer.from(overlaySvg), top: 0, left: 0 }];

  if (logoBuf) {
    if (scene.kind === "intro") {
      composites.push({ input: logoBuf, top: 288, left: 112 });
    } else if (scene.kind === "outro") {
      composites.push({ input: logoBuf, top: 270, left: Math.round(W / 2 - logoSize / 2) });
    } else {
      composites.push({ input: logoBuf, top: 62, left: 92 });
    }
  }

  await sharp(bgBuffer).composite(composites).png().toFile(outPngPath);
}

/** Native 9:16 frame for Reels and TikTok: text stays clear of the app overlays. */
async function renderVerticalFrame(
  scene: BroadcastScene,
  sceneIdx: number,
  totalScenes: number,
  displayDate: string,
  outPngPath: string
) {
  const W = 1080;
  const H = 1920;
  const LEFT = 72;
  const TEXT_W = 860;
  const serif = "Liberation Serif, DejaVu Serif, Georgia, serif";
  const sans = "Liberation Sans, DejaVu Sans, sans-serif";
  const mono = "JetBrains Mono, DejaVu Sans Mono, monospace";
  const bg = await sharp(scene.imagePath)
    .resize(W, H, { fit: "cover", position: "center" })
    .modulate({ brightness: 0.66, saturation: 0.85 })
    .toBuffer();

  const block = (lines: string[], y: number, step: number, attrs: string) =>
    lines.map((l, i) => `<text x="${LEFT}" y="${y + i * step}" ${attrs}>${escapeXml(l)}</text>`).join("\n");

  let body = "";
  if (scene.kind === "story") {
    const head = fitText(scene.headline, TEXT_W, [66, 58, 52, 46], 6);
    const sub = fitText(scene.subline, TEXT_W, [36, 33, 30], 7);
    const headStep = Math.round(head.size * 1.18);
    const subStep = Math.round(sub.size * 1.38);
    const top = 1500 - head.lines.length * headStep - sub.lines.length * subStep - 130;
    const subY = top + 90 + head.lines.length * headStep + 40;
    body = `
      <rect x="${LEFT}" y="${top - 70}" width="360" height="52" rx="5" fill="#C0272D" />
      <text x="${LEFT + 22}" y="${top - 35}" fill="#FFFFFF" font-family="${mono}" font-size="24" font-weight="700" letter-spacing="2">${escapeXml(scene.kicker.slice(0, 22).toUpperCase())}</text>
      <text x="${LEFT}" y="${top + 16}" fill="#F5C100" font-family="${mono}" font-size="26" font-weight="700">SOURCE · ${escapeXml(scene.sourceName.toUpperCase())}</text>
      ${block(head.lines, top + 100, headStep, `fill="#FFFFFF" font-family="${serif}" font-size="${head.size}" font-weight="700"`)}
      ${block(sub.lines, subY + 40, subStep, `fill="#EDE8DD" font-family="${sans}" font-size="${sub.size}"`)}
      <text x="${W - LEFT}" y="262" text-anchor="end" fill="#FFFFFF" font-family="${mono}" font-size="34" font-weight="700">${String(scene.storyIndex || 1).padStart(2, "0")} / ${String(scene.totalStories || 4).padStart(2, "0")}</text>`;
  } else if (scene.kind === "intro") {
    const title = fitText(scene.headline, TEXT_W, [46], 4);
    body = `
      <text x="${LEFT}" y="760" fill="#FFFFFF" font-family="${serif}" font-size="120" font-weight="700">THE ARTIST</text>
      <text x="${LEFT}" y="890" fill="#FFFFFF" font-family="${serif}" font-size="120" font-weight="700">DAILY NEWS</text>
      <rect x="${LEFT}" y="940" width="140" height="7" fill="#C0272D" />
      ${block(title.lines, 1030, 62, `fill="#EDE8DD" font-family="${sans}" font-size="46"`)}
      <text x="${LEFT}" y="1350" fill="#F5C100" font-family="${mono}" font-size="28" font-weight="700">${escapeXml(displayDate.toUpperCase())}</text>`;
  } else {
    body = `
      <text x="${W / 2}" y="850" text-anchor="middle" fill="#FFFFFF" font-family="${serif}" font-size="76" font-weight="700">ArtistDailyNews.com</text>
      <rect x="${W / 2 - 70}" y="910" width="140" height="6" fill="#C0272D" />
      <text x="${W / 2}" y="1000" text-anchor="middle" fill="#EDE8DD" font-family="${sans}" font-size="38">Full source-linked reports</text>
      <text x="${W / 2}" y="1110" text-anchor="middle" fill="#F5C100" font-family="${mono}" font-size="28" font-weight="700">ART MEANS BUSINESS</text>`;
  }

  const progress = Math.round((W * (sceneIdx + 1)) / totalScenes);
  const svg = `
    <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="v" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0E0E0D" stop-opacity="0.82" />
        <stop offset="30%" stop-color="#0E0E0D" stop-opacity="0.55" />
        <stop offset="100%" stop-color="#0A0A09" stop-opacity="0.95" />
      </linearGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#v)" />
      <rect x="0" y="0" width="${W}" height="8" fill="#C0272D" />
      <text x="${LEFT}" y="250" fill="#FFFFFF" font-family="${serif}" font-size="38" font-weight="700">ARTIST DAILY NEWS</text>
      <text x="${LEFT}" y="292" fill="#F5C100" font-family="${mono}" font-size="20" font-weight="700" letter-spacing="2">POWERED BY ARTISPRENEUR</text>
      ${body}
      <rect x="0" y="${H - 8}" width="${progress}" height="8" fill="#C0272D" />
    </svg>`;
  await sharp(bg).composite([{ input: Buffer.from(svg), top: 0, left: 0 }]).png().toFile(outPngPath);
}

async function main() {
  ensureDir(VIDEOS_DIR);
  ensureDir(WORK_DIR);

  const dateKey = getChicagoDateKey();
  const displayDate = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "America/Chicago",
  });

  console.log(`\n🎬 Building Artist Daily News 60s Landscape Video (${dateKey})...\n`);

  const stories = await loadTopDailyStories();
  const scripted = await buildBroadcastScript(stories, displayDate);

  // Resolve backdrop photos for each story
  const storyBackdrops = await Promise.all(
    stories.map((s, idx) => resolveSceneBackdrop(s.imageUrl, idx + 1))
  );

  const scenes: BroadcastScene[] = [
    {
      id: "intro",
      kind: "intro",
      kicker: "DAILY BRIEFING",
      headline: `${NUMBER_WORDS[stories.length]} ${stories.length === 1 ? "story" : "stories"} shaping independent music right now.`,
      subline: displayDate,
      sourceName: "Artist Daily News",
      narration: scripted.introNarration,
      imagePath: EDITORIAL_BG_POOL[0],
    },
    ...stories.map((story, idx) => ({
      id: `story-${idx + 1}`,
      kind: "story" as const,
      kicker: scripted.storyScripts[idx].kicker,
      headline: scripted.storyScripts[idx].headline,
      subline: scripted.storyScripts[idx].subline,
      sourceName: story.sourceName,
      sourceUrl: story.originalUrl || story.sourceUrl,
      publishedAt: story.publishedAt,
      slug: story.slug,
      narration: scripted.storyScripts[idx].narration,
      imagePath: storyBackdrops[idx],
      storyIndex: idx + 1,
      totalStories: stories.length,
    })),
    {
      id: "outro",
      kind: "outro",
      kicker: "SIGN OFF",
      headline: "ArtistDailyNews.com",
      subline: "Powered by Artispreneur · Art Means Business",
      sourceName: "Artispreneur",
      narration: scripted.outroNarration,
      imagePath: EDITORIAL_BG_POOL[2],
    },
  ];

  let voiceEngine = "";
  const segmentPaths: string[] = [];
  const verticalSegmentPaths: string[] = [];
  const chapters: DailyVideoManifest["chapters"] = [];
  let cursorSeconds = 0;

  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const framePath = path.join(WORK_DIR, `frame_${i}.png`);
    const voicePath = path.join(WORK_DIR, `voice_${i}.mp3`);
    const segPath = path.join(WORK_DIR, `segment_${i}.mp4`);
    const vFramePath = path.join(WORK_DIR, `vframe_${i}.png`);
    const vSegPath = path.join(WORK_DIR, `vsegment_${i}.mp4`);

    console.log(`🎙️  [${i + 1}/${scenes.length}] Synthesizing voice & compositing frame: ${scene.id}`);

    const [ttsRes] = await Promise.all([
      synthesizeCheckedSpeech(scene.id, scene.narration, voicePath),
      renderSceneFrame(scene, i, scenes.length, displayDate, framePath),
      renderVerticalFrame(scene, i, scenes.length, displayDate, vFramePath),
    ]);

    voiceEngine = ttsRes.engine;
    // Add natural 0.35s breath pad after each segment
    const padSec = i === scenes.length - 1 ? 0.8 : 0.35;
    const segDuration = Number((ttsRes.duration + padSec).toFixed(2));
    const totalFrames = Math.max(24, Math.round(segDuration * 24));

    // Render smooth 1920x1080 24fps cinematic segment with gentle editorial zoom drift + fade-in/out
    const zoomExpr =
      i % 2 === 0
        ? `min(zoom+0.00026,1.05)`
        : `if(eq(on,1),1.05,max(zoom-0.00026,1.0))`;

    for (const [frame, out, size] of [
      [framePath, segPath, "1920x1080"],
      [vFramePath, vSegPath, "1080x1920"],
    ]) {
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-loop",
        "1",
        "-i",
        frame,
        "-i",
        voicePath,
        "-filter_complex",
        `[0:v]scale=${size.replace("x", ":")},zoompan=z='${zoomExpr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${totalFrames}:s=${size}:fps=24,fade=t=in:st=0:d=0.3,fade=t=out:st=${Math.max(
          0.3,
          segDuration - 0.3
        )}:d=0.3,format=yuv420p[v];[1:a]apad=pad_dur=${padSec},loudnorm=I=-16:TP=-1.5:LRA=11[a]`,
        "-map",
        "[v]",
        "-map",
        "[a]",
        "-t",
        String(segDuration),
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "22",
        "-r",
        "24",
        "-c:a",
        "aac",
        "-ar",
        "44100",
        "-ac",
        "2",
        "-b:a",
        "192k",
        out,
      ],
      { stdio: "pipe" }
    );
    }

    segmentPaths.push(segPath);
    verticalSegmentPaths.push(vSegPath);
    chapters.push({
      id: scene.id,
      label:
        scene.kind === "intro"
          ? "Opening"
          : scene.kind === "outro"
            ? "Sign-Off"
            : `Story ${String(scene.storyIndex).padStart(2, "0")}`,
      headline: scene.headline,
      sourceName: scene.sourceName,
      sourceUrl: scene.sourceUrl,
      publishedAt: scene.publishedAt,
      slug: scene.slug,
      startSeconds: Number(cursorSeconds.toFixed(1)),
      endSeconds: Number((cursorSeconds + segDuration).toFixed(1)),
      narration: scene.narration,
    });
    cursorSeconds += segDuration;
  }

  // Save crisp 1920x1080 poster thumbnail (Story 1 broadcast card looks super engaging as poster)
  const posterPath = path.join(VIDEOS_DIR, "daily-brief-poster.jpg");
  const posterSource = fs.existsSync(path.join(WORK_DIR, "frame_1.png"))
    ? path.join(WORK_DIR, "frame_1.png")
    : path.join(WORK_DIR, "frame_0.png");
  await sharp(posterSource).jpeg({ quality: 88 }).toFile(posterPath);

  const latestVideoPath = path.join(VIDEOS_DIR, "daily-brief-latest.mp4");
  const verticalVideoPath = path.join(VIDEOS_DIR, "daily-brief-vertical.mp4");
  const archiveVideoPath = path.join(VIDEOS_DIR, `adn-brief-${dateKey}.mp4`);
  for (const [tag, segments, outPath] of [
    ["wide", segmentPaths, latestVideoPath],
    ["tall", verticalSegmentPaths, verticalVideoPath],
  ] as const) {
  // Concatenate all segments cleanly
  const concatListPath = path.join(WORK_DIR, `concat_${tag}.txt`);
  fs.writeFileSync(
    concatListPath,
    segments.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join("\n"),
    "utf8"
  );

  const rawConcatPath = path.join(WORK_DIR, `concat_raw_${tag}.mp4`);
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      concatListPath,
      "-c",
      "copy",
      rawConcatPath,
    ],
    { stdio: "pipe" }
  );

  // Mix subtle, warm analog Rhodes chord underscore (-24dB) under voiceover for NPR/Monocle studio polish
  const totalDur = Number(cursorSeconds.toFixed(2));
    
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-i",
      rawConcatPath,
      "-f",
      "lavfi",
      "-t",
      String(totalDur),
      "-i",
      "aevalsrc=0.025*sin(2*PI*130.81*t)+0.018*sin(2*PI*196.00*t)+0.014*sin(2*PI*246.94*t)+0.010*sin(2*PI*293.66*t):s=44100:c=stereo",
      "-filter_complex",
      `[1:a]lowpass=f=680,tremolo=f=0.35:d=0.35,afade=t=in:st=0:d=1.5,afade=t=out:st=${Math.max(
        1,
        totalDur - 2.0
      )}:d=2.0,volume=0.38[bed];[0:a][bed]amix=inputs=2:duration=first:dropout_transition=2[aout]`,
      "-map",
      "0:v",
      "-map",
      "[aout]",
      "-c:v",
      "copy",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-movflags",
      "+faststart",
      outPath,
    ],
    { stdio: "pipe" }
  );
  }

  fs.copyFileSync(latestVideoPath, archiveVideoPath);

  const finalDur = getAudioDuration(latestVideoPath);
  const manifest: DailyVideoManifest = {
    episodeId: `adn-brief-${dateKey}`,
    dateKey,
    displayDate,
    title: `Artist Daily News — ${displayDate}`,
    dek: `Today's briefing covering ${stories
      .slice(0, 3)
      .map((s) => s.sourceName)
      .join(", ")}, and more.`,
    videoUrl: "/videos/daily-brief-latest.mp4",
    verticalVideoUrl: "/videos/daily-brief-vertical.mp4",
    archiveUrl: `/videos/adn-brief-${dateKey}.mp4`,
    posterUrl: "/videos/daily-brief-poster.jpg",
    durationSeconds: Math.round(finalDur),
    durationFormatted: formatMMSS(finalDur),
    aspectRatio: "16:9",
    resolution: "1920x1080",
    voiceEngine,
    scriptEngine: scripted.scriptEngine,
    generatedAt: new Date().toISOString(),
    chapters,
  };

  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), "utf8");

  const stats = fs.statSync(latestVideoPath);
  console.log(`\n✅ Daily Broadcast Video Published!`);
  console.log(`   File:      ${latestVideoPath} (${(stats.size / (1024 * 1024)).toFixed(2)} MB)`);
  console.log(`   Archive:   ${archiveVideoPath}`);
  console.log(`   Duration:  ${manifest.durationFormatted} (${manifest.durationSeconds}s) · 1920x1080 Landscape`);
  console.log(`   Voice:     ${manifest.voiceEngine}`);
  console.log(`   Script:    ${manifest.scriptEngine}`);
  console.log(`   Manifest:  ${MANIFEST_PATH}\n`);
}

main().catch((err) => {
  console.error("[ADN Video Fatal Error]", err);
  process.exit(1);
});
