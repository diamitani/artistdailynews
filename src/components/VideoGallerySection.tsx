"use client";

import { useState, useMemo } from "react";
import { VideoItem } from "@/lib/types";
import { CURATED_MEDIA_CHANNELS } from "@/lib/media-channels";
import { Play, X, ExternalLink, Search, ArrowUpRight, Rss } from "lucide-react";

interface VideoGallerySectionProps {
  videos: VideoItem[];
}

export function VideoGallerySection({ videos }: VideoGallerySectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [activeModalVideo, setActiveModalVideo] = useState<VideoItem | null>(null);
  const [showChannelsModal, setShowChannelsModal] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");

  const categories = [
    { id: "all", label: "All Masterclasses" },
    { id: "essay", label: "Business Essays" },
    { id: "masterclass", label: "DAW & Audio" },
    { id: "interview", label: "A&R & Legal" },
    { id: "documentary", label: "Culture" },
  ];

  const filteredVideos = useMemo(() => {
    let list = videos;
    if (selectedCategory !== "all") {
      list = list.filter((v) => v.category === selectedCategory);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          v.channelName.toLowerCase().includes(q) ||
          v.description.toLowerCase().includes(q) ||
          v.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return list;
  }, [videos, selectedCategory, searchQuery]);

  const featuredVideo = filteredVideos[0] || videos[0];
  const sidePlaylistVideos = filteredVideos.slice(1, 6);
  const lowerGridVideos = filteredVideos.slice(6, 14);

  return (
    <section className="space-y-8">
      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--text-primary)] pb-4">
        <div className="space-y-1.5">
          <h2 className="font-serif-headline text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
            Masterclasses &amp; Video Essays
          </h2>
          <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
            Curated studio breakdowns, music-business investigations, and legal interviews from {CURATED_MEDIA_CHANNELS.length} independent creator channels.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowChannelsModal(true)}
          className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[var(--accent-primary)] hover:underline shrink-0 cursor-pointer self-start lg:self-auto"
        >
          <span>Browse All {CURATED_MEDIA_CHANNELS.length} Channels</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Category Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-2 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border ${
                  isSelected
                    ? "bg-[#141413] text-[#F7F4EE] border-[#141413]"
                    : "bg-[var(--bg-card)] text-[var(--text-secondary)] border-[var(--border-color)] hover:border-[var(--text-primary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <input
            type="text"
            placeholder="Filter video library..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-md px-3 py-2 pl-8 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--text-primary)]"
          />
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-2.5" />
        </div>
      </div>

      {/* Asymmetric Featured Video (7 Cols) + Hairline Playlist (5 Cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {featuredVideo && (
          <div className="lg:col-span-7">
            <div
              onClick={() => setActiveModalVideo(featuredVideo)}
              className="group cursor-pointer space-y-4"
            >
              <div className="relative aspect-video w-full rounded-md overflow-hidden bg-[#141413] border border-[var(--border-color)]">
                <img
                  src={featuredVideo.thumbnailUrl}
                  alt={featuredVideo.title}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />

                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="w-16 h-16 rounded-full bg-[#C0272D] text-white flex items-center justify-center shadow-xl group-hover:scale-105 transition-transform pl-1">
                    <Play className="w-7 h-7 fill-current" />
                  </span>
                </div>

                <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between font-mono text-[11px] text-white/95">
                  <span className="uppercase tracking-wider font-semibold">
                    {featuredVideo.channelName}
                  </span>
                  <span className="bg-black/75 px-2 py-0.5 rounded tabular-nums">
                    {featuredVideo.duration}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--text-muted)]">
                  <span className="font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                    {featuredVideo.channelName}
                  </span>
                  {featuredVideo.viewsFormatted && (
                    <>
                      <span aria-hidden="true">&middot;</span>
                      <span>{featuredVideo.viewsFormatted}</span>
                    </>
                  )}
                  <span aria-hidden="true">&middot;</span>
                  <span>{featuredVideo.publishedAt}</span>
                </div>

                <h3 className="font-serif-headline text-2xl font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors leading-snug">
                  {featuredVideo.title}
                </h3>

                <p className="text-sm text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                  {featuredVideo.description}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Up Next Side Column */}
        <div className="lg:col-span-5 lg:border-l lg:border-[var(--border-color)] lg:pl-8 space-y-3">
          <div className="flex items-center justify-between font-mono text-[11px] text-[var(--text-muted)] pb-2 border-b border-[var(--border-color)]">
            <span className="font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Up Next
            </span>
            <span>{filteredVideos.length} videos</span>
          </div>

          <div className="divide-y divide-[var(--border-color)]">
            {sidePlaylistVideos.map((video) => (
              <button
                key={video.id}
                type="button"
                onClick={() => setActiveModalVideo(video)}
                className="w-full text-left group flex gap-3.5 py-3.5 first:pt-1 cursor-pointer"
              >
                <div className="relative w-32 aspect-[16/10] rounded overflow-hidden shrink-0 bg-[#141413]">
                  <img
                    src={video.thumbnailUrl}
                    alt={video.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                  />
                  <span className="absolute bottom-1 right-1 bg-black/80 px-1.5 py-0.5 rounded text-[9px] font-mono text-white tabular-nums">
                    {video.duration}
                  </span>
                </div>

                <div className="min-w-0 flex flex-col justify-between py-0.5">
                  <div>
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-primary)] block truncate">
                      {video.channelName}
                    </span>
                    <h4 className="font-serif font-semibold text-sm text-[var(--text-primary)] line-clamp-2 leading-snug group-hover:text-[var(--accent-primary)] transition-colors mt-0.5">
                      {video.title}
                    </h4>
                  </div>
                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                    {video.viewsFormatted ? `${video.viewsFormatted} · ` : ""}
                    {video.publishedAt}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Curated Lower Strip (4 Cols, Max 8 Items for Clean Pacing) */}
      {lowerGridVideos.length > 0 && (
        <div className="pt-6 border-t border-[var(--border-color)]">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {lowerGridVideos.map((video) => (
              <button
                key={video.id}
                type="button"
                onClick={() => setActiveModalVideo(video)}
                className="group text-left flex flex-col justify-between space-y-2.5 cursor-pointer"
              >
                <div className="space-y-2.5">
                  <div className="relative aspect-[16/10] rounded-md overflow-hidden bg-[#141413] border border-[var(--border-color)]">
                    <img
                      src={video.thumbnailUrl}
                      alt={video.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                    />
                    <span className="absolute bottom-1.5 right-1.5 bg-black/80 px-1.5 py-0.5 rounded text-[10px] font-mono text-white tabular-nums">
                      {video.duration}
                    </span>
                  </div>

                  <div className="font-mono text-[10px] text-[var(--text-muted)] flex items-center justify-between gap-2">
                    <span className="font-semibold uppercase tracking-wider text-[var(--accent-primary)] truncate">
                      {video.channelName}
                    </span>
                    <span className="shrink-0">{video.publishedAt}</span>
                  </div>

                  <h4 className="font-serif font-semibold text-sm text-[var(--text-primary)] line-clamp-2 leading-snug group-hover:text-[var(--accent-primary)] transition-colors">
                    {video.title}
                  </h4>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 27-Channel Directory Modal */}
      {showChannelsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-xs">
          <div className="fixed inset-0" onClick={() => setShowChannelsModal(false)} />
          <div className="relative w-full max-w-5xl max-h-[85vh] bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-md overflow-hidden shadow-2xl z-10 flex flex-col">
            <div className="p-5 border-b border-[var(--border-color)] flex items-center justify-between bg-[var(--bg-card)]">
              <div>
                <h3 className="font-serif text-xl font-bold text-[var(--text-primary)]">
                  Curated Music Industry Channels ({CURATED_MEDIA_CHANNELS.length})
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Verified independent creator and trade press channels indexed by Artist Daily News.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowChannelsModal(false)}
                aria-label="Close channel directory"
                className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {CURATED_MEDIA_CHANNELS.map((ch) => (
                  <div
                    key={ch.id}
                    className="p-4 rounded-md bg-[var(--bg-card)] border border-[var(--border-color)] flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)] mb-1">
                        <span className="text-[var(--accent-primary)] font-semibold">{ch.handle}</span>
                        <span>{ch.category}</span>
                      </div>
                      <h4 className="font-serif font-bold text-base text-[var(--text-primary)]">
                        {ch.name}
                      </h4>
                      <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed line-clamp-2">
                        {ch.description}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs font-mono">
                      <span className="text-[10px] text-[var(--text-muted)]">
                        {ch.subscribers ? `${ch.subscribers} subs` : "Active Feed"}
                      </span>
                      <div className="flex items-center gap-2.5">
                        {ch.rssFeedUrl && (
                          <a
                            href={ch.rssFeedUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            title="RSS Feed"
                          >
                            <Rss className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <a
                          href={ch.youtubeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline font-semibold text-[11px]"
                        >
                          <span>YouTube</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Video Modal Player */}
      {activeModalVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-xs">
          <div className="fixed inset-0" onClick={() => setActiveModalVideo(null)} />
          <div className="relative w-full max-w-4xl bg-[#141413] border border-white/15 rounded-md overflow-hidden shadow-2xl z-10 flex flex-col">
            <div className="p-4 border-b border-white/10 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 truncate">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F5C100] shrink-0">
                  {activeModalVideo.channelName}
                </span>
                <span className="text-white/25">&middot;</span>
                <span className="text-sm font-medium text-white truncate">
                  {activeModalVideo.title}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveModalVideo(null)}
                aria-label="Close video player"
                className="p-1.5 rounded-md text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative aspect-video w-full bg-black">
              <iframe
                src={`${activeModalVideo.embedUrl}?autoplay=1&rel=0`}
                title={activeModalVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>

            <div className="p-5 bg-[var(--bg-card)] space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h3 className="font-serif font-bold text-lg text-[var(--text-primary)]">
                  {activeModalVideo.title}
                </h3>
                <a
                  href={activeModalVideo.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[var(--accent-primary)] hover:underline shrink-0"
                >
                  <span>Watch on YouTube</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {activeModalVideo.description}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
