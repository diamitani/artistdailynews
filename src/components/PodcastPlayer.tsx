"use client";

import { useState } from "react";
import { PodcastEpisode } from "@/lib/types";
import { Play, Pause, ExternalLink } from "lucide-react";

interface PodcastPlayerProps {
  episodes: PodcastEpisode[];
}

export function PodcastPlayer({ episodes }: PodcastPlayerProps) {
  const [playingId, setPlayingId] = useState<string | null>(null);

  const togglePlay = (id: string) => {
    setPlayingId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-0 md:divide-x md:divide-[var(--border-color)]">
      {episodes.map((ep, idx) => {
        const isPlaying = playingId === ep.id;

        return (
          <article
            key={ep.id}
            className={`group flex flex-col justify-between space-y-4 ${
              idx === 0
                ? "md:pr-8"
                : idx === 1
                  ? "md:px-8"
                  : "md:pl-8"
            }`}
          >
            <div className="space-y-3">
              <div className="relative aspect-[16/10] w-full rounded-md overflow-hidden bg-[#141413] border border-[var(--border-color)]">
                <img
                  src={ep.imageUrl}
                  alt={ep.title}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => togglePlay(ep.id)}
                    aria-label={isPlaying ? `Pause ${ep.title}` : `Preview ${ep.title}`}
                    className="w-12 h-12 rounded-full bg-[#C0272D] hover:bg-[#9E1D22] text-white flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="w-5 h-5 fill-current" />
                    ) : (
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    )}
                  </button>
                </div>
                <span className="absolute bottom-2 right-2 bg-black/80 text-[10px] text-white px-2 py-0.5 rounded font-mono tabular-nums">
                  {ep.duration}
                </span>
              </div>

              <div className="space-y-1.5">
                <p className="font-mono text-[11px] text-[var(--accent-primary)] font-semibold uppercase tracking-wider">
                  {ep.showName} &middot; {ep.host}
                </p>
                <h3 className="font-serif-headline text-lg font-bold text-[var(--text-primary)] leading-snug group-hover:text-[var(--accent-primary)] transition-colors">
                  {ep.title}
                </h3>
              </div>

              <p className="text-sm text-[var(--text-secondary)] line-clamp-3 leading-relaxed">
                {ep.summary}
              </p>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
              {isPlaying && (
                <div className="flex items-center justify-between text-xs font-mono text-[var(--accent-primary)] bg-[var(--bg-secondary)] px-3 py-2 rounded">
                  <span>Listening preview active</span>
                  <button
                    type="button"
                    onClick={() => setPlayingId(null)}
                    className="underline cursor-pointer"
                  >
                    Stop
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between font-mono text-[11px] text-[var(--text-muted)]">
                <a
                  href={ep.spotifyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] transition-colors"
                >
                  <span>Spotify</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={ep.appleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] transition-colors"
                >
                  <span>Apple Podcasts</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
