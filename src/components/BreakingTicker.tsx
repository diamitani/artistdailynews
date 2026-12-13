"use client";

import { ArrowUpRight } from "lucide-react";

interface TickerArticle {
  id?: string;
  title: string;
  url?: string;
  originalUrl?: string;
  pillar?: string;
  category?: string;
  source_name?: string;
  sourceName?: string;
  isBreaking?: boolean;
}

interface BreakingTickerProps {
  articles: TickerArticle[];
}

export function BreakingTicker({ articles }: BreakingTickerProps) {
  const getHref = (a: TickerArticle) => {
    const candidate = (a.originalUrl || a.url || "").trim();
    return /^https?:\/\//i.test(candidate) ? candidate : "";
  };

  const validArticles = (articles || []).filter((a) => !!getHref(a));
  if (validArticles.length === 0) return null;

  const tickerItems = validArticles.slice(0, 8);

  return (
    <div className="bg-[#141413] text-[#EFEAE0] border-b border-white/10 overflow-hidden">
      <div className="max-w-full flex items-center h-9">
        <div className="shrink-0 h-full bg-[var(--accent-primary)] text-white font-mono font-bold text-[10px] uppercase tracking-[0.2em] px-4 flex items-center z-10">
          Wire
        </div>

        <div className="overflow-hidden relative flex-1">
          <div className="ticker-scroll flex items-center gap-10 px-6 text-xs">
            {[...tickerItems, ...tickerItems].map((article, idx) => {
              const source = article.source_name || article.sourceName || "Industry Wire";
              const url = getHref(article);

              return (
                <a
                  key={`${article.id || idx}-${idx}`}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 shrink-0 whitespace-nowrap group text-[#D6CFC3] hover:text-white transition-colors"
                >
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#F5C100]">
                    {source}
                  </span>
                  <span aria-hidden="true" className="text-white/30">
                    &middot;
                  </span>
                  <span className="font-normal">
                    {article.title.length > 68
                      ? `${article.title.slice(0, 68).trimEnd()}…`
                      : article.title}
                  </span>
                  <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity text-[#F5C100]" />
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
