"use client";

import { Article } from "@/lib/types";
import { X, ExternalLink, Clock, ArrowRight } from "lucide-react";
import Link from "next/link";
import { formatTimeAgo } from "@/lib/utils";

interface SummaryDrawerProps {
  article: Article | null;
  onClose: () => void;
}

export function SummaryDrawer({ article, onClose }: SummaryDrawerProps) {
  if (!article) return null;

  const hasOutbound = !!article.originalUrl && /^https?:\/\//i.test(article.originalUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="30-Second Executive Brief"
    >
      <div className="flex-1 cursor-pointer" onClick={onClose} />

      <div className="w-full max-w-lg bg-[var(--bg-primary)] border-l border-[var(--border-color)] h-full overflow-y-auto p-6 sm:p-8 flex flex-col justify-between shadow-2xl text-[var(--text-primary)]">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-4">
            <div className="flex items-center gap-2.5 font-mono text-[11px] text-[var(--text-muted)]">
              <span className="font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                30-Second Brief
              </span>
              <span aria-hidden="true">&middot;</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {article.readTimeMinutes || 3} min read
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close brief"
              className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Source & Title */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 font-mono text-xs text-[var(--text-muted)]">
              <span className="font-semibold text-[var(--text-primary)] uppercase tracking-wider">
                {article.sourceName}
              </span>
              <span aria-hidden="true">&middot;</span>
              <span>{formatTimeAgo(article.publishedAt)}</span>
            </div>
            <h2 className="font-serif-headline text-2xl sm:text-3xl font-bold text-[var(--text-primary)] leading-snug">
              {article.title}
            </h2>
          </div>

          {/* Executive Synthesis */}
          <div className="pt-4 border-t border-[var(--border-color)] space-y-2">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)] font-semibold">
              Summary
            </h3>
            <p className="text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed">
              {article.summary}
            </p>
          </div>

          {/* Key Takeaways */}
          {article.bullets && article.bullets.length > 0 && (
            <div className="pt-4 border-t border-[var(--border-color)] space-y-3">
              <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)] font-semibold">
                Key Takeaways
              </h3>
              <ol className="space-y-3">
                {article.bullets.map((bullet, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm text-[var(--text-primary)] leading-relaxed">
                    <span className="font-mono text-xs font-bold text-[var(--accent-primary)] pt-0.5 shrink-0">
                      0{idx + 1}
                    </span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Artist Takeaway */}
          {article.takeaway && (
            <div className="p-4 rounded-md bg-[var(--bg-secondary)] border border-[var(--border-color)] space-y-1.5">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-primary)]">
                For Independent Artists
              </div>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {article.takeaway}
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="pt-6 border-t border-[var(--border-color)] mt-8 flex items-center justify-between gap-3">
          <Link
            href={`/news/${article.slug}`}
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[var(--accent-primary)] hover:underline"
          >
            <span>Open Briefing Page</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>

          {hasOutbound && (
            <a
              href={article.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-brand text-xs py-2 px-4"
            >
              <span>Original Source</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
