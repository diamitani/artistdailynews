"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Pause, Download, FileText, ChevronDown, ChevronUp, ArrowUpRight, Volume2 } from "lucide-react";

export interface DailyVideoChapter {
  id: string;
  label: string;
  headline: string;
  sourceName: string;
  sourceUrl?: string;
  slug?: string;
  startSeconds: number;
  endSeconds: number;
  narration: string;
}

export interface DailyVideoManifestData {
  episodeId: string;
  dateKey: string;
  displayDate: string;
  title: string;
  dek: string;
  videoUrl: string;
  archiveUrl: string;
  posterUrl: string;
  durationSeconds: number;
  durationFormatted: string;
  aspectRatio: string;
  resolution: string;
  voiceEngine: string;
  scriptEngine: string;
  generatedAt: string;
  chapters: DailyVideoChapter[];
}

function formatTimestamp(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

export function DailyBroadcastPlayer({ manifest }: { manifest: DailyVideoManifestData }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [showTranscript, setShowTranscript] = useState(false);

  useEffect(() => {
    const onPlayEvent = () => {
      const video = videoRef.current;
      if (!video) return;
      setHasStarted(true);
      video.play().catch(() => {});
    };
    window.addEventListener("adn:play-daily-broadcast", onPlayEvent);
    return () => window.removeEventListener("adn:play-daily-broadcast", onPlayEvent);
  }, []);

  const storyChapters = manifest.chapters.filter((c) => c.id.startsWith("story-"));

  const activeChapterId =
    manifest.chapters.find(
      (ch) => currentTime >= ch.startSeconds && currentTime < ch.endSeconds
    )?.id || manifest.chapters[0]?.id;

  const handleTogglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      setHasStarted(true);
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  };

  const handleSeekToChapter = (chapter: DailyVideoChapter) => {
    const video = videoRef.current;
    if (!video) return;
    setHasStarted(true);
    video.currentTime = chapter.startSeconds;
    video.play().catch(() => {});
  };

  return (
    <section
      id="daily-broadcast"
      aria-label="Daily 60-Second Video Briefing"
      className="bg-[#141413] text-[#F7F4EE] border-y border-white/10"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-white/15">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#F5C100]">
              Daily Video Briefing &middot; {manifest.displayDate}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-white tracking-tight leading-tight">
              The 60-Second Music Industry Broadcast
            </h2>
            <p className="text-sm text-[#BDB6AA] leading-relaxed">
              {manifest.dek}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 font-mono text-[11px] text-[#BDB6AA]">
            <span>{manifest.durationFormatted}</span>
            <span aria-hidden="true" className="text-white/25">&middot;</span>
            <span>{manifest.aspectRatio} HD</span>
            <span aria-hidden="true" className="text-white/25">&middot;</span>
            <a
              href={manifest.videoUrl}
              download={`artist-daily-news-${manifest.dateKey}.mp4`}
              className="inline-flex items-center gap-1.5 text-[#F7F4EE] hover:text-[#F5C100] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download MP4</span>
            </a>
          </div>
        </div>

        {/* Asymmetric Broadcast Stage: 8-Col 16:9 Theater + 4-Col Interactive Rundown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 pt-8 items-start">
          {/* Landscape Video Stage */}
          <div className="lg:col-span-8 space-y-4">
            <div className="relative aspect-video w-full bg-black rounded-md overflow-hidden border border-white/15 shadow-2xl">
              <video
                ref={videoRef}
                src={manifest.videoUrl}
                poster={manifest.posterUrl}
                controls={hasStarted}
                playsInline
                preload="metadata"
                onPlay={() => {
                  setIsPlaying(true);
                  setHasStarted(true);
                }}
                onPause={() => setIsPlaying(false)}
                onEnded={() => setIsPlaying(false)}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                className="w-full h-full object-cover"
              />

              {/* Editorial Play Curtain before first play */}
              {!hasStarted && (
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label="Play today's 60-second Artist Daily News broadcast"
                  className="group absolute inset-0 flex flex-col items-center justify-center bg-black/35 hover:bg-black/25 transition-colors cursor-pointer"
                >
                  <span className="w-20 h-20 rounded-full bg-[#C0272D] group-hover:bg-[#9E1D22] text-white flex items-center justify-center shadow-2xl transition-transform duration-200 group-hover:scale-105 pl-1">
                    <Play className="w-8 h-8 fill-current" />
                  </span>
                  <span className="mt-4 font-mono text-xs uppercase tracking-[0.2em] text-white bg-black/70 px-3.5 py-1.5 rounded">
                    Play Today&apos;s Broadcast &middot; {manifest.durationFormatted}
                  </span>
                </button>
              )}
            </div>

            {/* Sub-player controls & Transcript disclosure */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-1 text-xs text-[#BDB6AA]">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-white/10 hover:bg-white/15 text-white font-medium transition-colors"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{hasStarted ? "Resume" : "Watch Episode"}</span>
                    </>
                  )}
                </button>

                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#BDB6AA]">
                  <Volume2 className="w-3.5 h-3.5 text-[#F5C100]" />
                  <span>Voiceover + Studio Underscore</span>
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowTranscript((v) => !v)}
                className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#D6CFC3] hover:text-white transition-colors"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{showTranscript ? "Hide Broadcast Script" : "Read Broadcast Script"}</span>
                {showTranscript ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {showTranscript && (
              <div className="p-5 rounded-md bg-white/[0.04] border border-white/10 space-y-3 text-sm text-[#D6CFC3] leading-relaxed">
                {manifest.chapters.map((ch) => (
                  <div key={ch.id} className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => handleSeekToChapter(ch)}
                      className="font-mono text-[11px] text-[#F5C100] hover:underline shrink-0 pt-0.5 tabular-nums"
                    >
                      {formatTimestamp(ch.startSeconds)}
                    </button>
                    <p>{ch.narration}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Interactive Chapter Rundown (4 Cols) */}
          <div className="lg:col-span-4 flex flex-col justify-between space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-white/15">
              <h3 className="font-serif text-lg font-bold text-white">
                In Today&apos;s Broadcast
              </h3>
              <span className="font-mono text-[11px] text-[#BDB6AA]">
                {storyChapters.length} Stories
              </span>
            </div>

            <ol className="divide-y divide-white/10">
              {storyChapters.map((chapter, idx) => {
                const isActive = hasStarted && activeChapterId === chapter.id;
                return (
                  <li key={chapter.id} className="py-3.5 first:pt-0">
                    <button
                      type="button"
                      onClick={() => handleSeekToChapter(chapter)}
                      className={`w-full text-left group transition-colors ${
                        isActive ? "text-white" : "text-[#D6CFC3] hover:text-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px] mb-1.5">
                        <span
                          className={`uppercase tracking-wider font-semibold ${
                            isActive ? "text-[#F5C100]" : "text-[#C0272D]"
                          }`}
                        >
                          0{idx + 1} &middot; {chapter.sourceName}
                        </span>
                        <span className="tabular-nums text-[#BDB6AA] group-hover:text-white">
                          {formatTimestamp(chapter.startSeconds)}
                        </span>
                      </div>

                      <p className="font-serif text-[15px] font-semibold leading-snug text-white group-hover:text-[#F5C100] transition-colors line-clamp-2">
                        {chapter.headline}
                      </p>
                    </button>

                    {chapter.sourceUrl && /^https?:\/\//.test(chapter.sourceUrl) && (
                      <div className="mt-2">
                        <a
                          href={chapter.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-[10px] text-[#9E978B] hover:text-[#F7F4EE] transition-colors"
                        >
                          <span>Read {chapter.sourceName} report</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>

            <div className="pt-4 border-t border-white/15 flex items-center justify-between text-[11px] font-mono text-[#9E978B]">
              <span>Published daily &middot; Artispreneur</span>
              <span>1920&times;1080</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
