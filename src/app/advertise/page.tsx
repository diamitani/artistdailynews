"use client";

import { BreakingTicker } from "@/components/BreakingTicker";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { MOCK_ARTICLES } from "@/lib/mock-articles";
import { SPONSORSHIP_PACKAGES } from "@/lib/feeds-config";
import { Megaphone, CheckCircle2, Download, Palette, FileText, Check } from "lucide-react";

export default function AdvertisePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-primary)] text-[var(--text-primary)] justify-between">
      <BreakingTicker articles={MOCK_ARTICLES} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12 w-full">
        
        {/* Page Hero */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center space-x-2 bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[var(--accent-primary)] px-3.5 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider">
            <Megaphone className="w-3.5 h-3.5" />
            <span>Media Kit & Rate Card</span>
          </div>

          <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold text-[var(--text-primary)] leading-tight">
            Reach Independent Music Creators
          </h1>

          <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed">
            Directly market your audio gear, distribution service, plug-in suite, law firm, or music tech software to independent rights holders who invest in their business.
          </p>
        </div>

        {/* Figures from the Artispreneur Kit account, pulled Dec 31, 2026. This is
            the Artispreneur artist list, not Artist Daily News readers. */}
        <div className="card-brand p-6 sm:p-8 max-w-3xl mx-auto text-center space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <div className="text-3xl font-black font-mono">8,296</div>
              <div className="text-sm text-[var(--text-secondary)]">email subscribers</div>
            </div>
            <div>
              <div className="text-3xl font-black font-mono">7%</div>
              <div className="text-sm text-[var(--text-secondary)]">average open rate, last 90 days</div>
            </div>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Artispreneur&apos;s artist email list, built from artists imported into Artispreneur.
            These are not Artist Daily News subscribers. As of December 31, 2026.
          </p>
        </div>

        {/* Sponsorship Packages Grid */}
        <div id="sponsor-packages" className="space-y-6">
          <div className="text-center space-y-2">
            <h2 className="font-serif text-3xl font-bold text-[var(--text-primary)]">
              Select Your Media Placement Package
            </h2>
            <p className="text-xs text-[var(--text-muted)] font-mono">
              Flat rates for placements on the site. Email placements are not available yet.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {SPONSORSHIP_PACKAGES.map((pkg) => (
              <div
                key={pkg.id}
                className={`card-brand p-6 sm:p-8 flex flex-col justify-between space-y-6 relative ${
                  pkg.highlight ? "!border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/20 shadow-md" : ""
                }`}
              >
                <div className="space-y-4">
                  <div>
                    <h3 className="font-serif font-bold text-xl text-[var(--text-primary)]">{pkg.name}</h3>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">{pkg.description}</p>
                  </div>

                  <div className="flex items-baseline space-x-1">
                    <span className="text-3xl font-black text-[var(--text-primary)] font-mono">{pkg.priceFormatted}</span>
                    <span className="text-xs text-[var(--text-muted)] font-mono">/ placement</span>
                  </div>

                  <div className="space-y-2.5 pt-4 border-t border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
                    {pkg.features.map((d, idx) => (
                      <div key={idx} className="flex items-start space-x-2">
                        <CheckCircle2 className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
                        <span>{d}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 pt-4 border-t border-[var(--border-color)]">
                  <a
                    href={`mailto:pat@artispreneur.com?subject=${encodeURIComponent(`Advertising enquiry: ${pkg.name}`)}`}
                    className={`block text-center ${pkg.highlight ? "btn-brand w-full py-2.5" : "btn-brand-outline w-full py-2.5"}`}
                  >
                    Email us about this &rarr;
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Official Brand Identity & Media Kit Asset Downloads */}
        <div className="card-brand p-8 sm:p-10 space-y-8 border-2 border-[var(--accent-primary)]/20">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[var(--border-color)] pb-6">
            <div>
              <div className="inline-flex items-center space-x-2 text-[var(--accent-primary)] text-xs font-mono font-bold uppercase tracking-wider mb-2">
                <Palette className="w-4 h-4" />
                <span>Artispreneur Ecosystem Brand Kit</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
                Official Brand Guidelines & Press Assets
              </h2>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Approved high-resolution vectors, badge lockups, and color specifications for festival programs, sponsor banners, and press releases.
              </p>
            </div>
            <a
              href="/artispreneur-logo.png"
              download="artispreneur-brand-assets.png"
              className="btn-brand text-xs px-6 py-3 shrink-0 flex items-center justify-center space-x-2"
            >
              <Download className="w-4 h-4" />
              <span>Download Full Brand Kit</span>
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Color Palette Specification */}
            <div className="space-y-3 bg-[var(--bg-secondary)] p-5 rounded-xl border border-[var(--border-color)]">
              <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                Brand Palette
              </h4>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between p-2 rounded bg-[var(--bg-card)] border border-[var(--border-color)]">
                  <div className="flex items-center space-x-2">
                    <span className="w-4 h-4 rounded-full bg-[#C0272D] border border-black/10"></span>
                    <span className="font-bold">Artispreneur Crimson</span>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">#C0272D</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded bg-[var(--bg-card)] border border-[var(--border-color)]">
                  <div className="flex items-center space-x-2">
                    <span className="w-4 h-4 rounded-full bg-[#FED001] border border-black/10"></span>
                    <span className="font-bold">Champagne Gold</span>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">#FED001</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded bg-[var(--bg-card)] border border-[var(--border-color)]">
                  <div className="flex items-center space-x-2">
                    <span className="w-4 h-4 rounded-full bg-[#0A0A0B] border border-black/10"></span>
                    <span className="font-bold">Obsidian Black</span>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">#0A0A0B</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded bg-[var(--bg-card)] border border-[var(--border-color)]">
                  <div className="flex items-center space-x-2">
                    <span className="w-4 h-4 rounded-full bg-[#F6F1E8] border border-black/10"></span>
                    <span className="font-bold">Editorial Bone</span>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">#F6F1E8</span>
                </div>
              </div>
            </div>

            {/* Typography Tokens */}
            <div className="space-y-3 bg-[var(--bg-secondary)] p-5 rounded-xl border border-[var(--border-color)]">
              <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                Typography System
              </h4>
              <div className="space-y-2 text-xs">
                <div className="p-2 rounded bg-[var(--bg-card)] border border-[var(--border-color)]">
                  <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase block">Headlines & Display</span>
                  <span className="font-serif text-base font-bold text-[var(--text-primary)]">Libre Baskerville / Newsreader</span>
                </div>
                <div className="p-2 rounded bg-[var(--bg-card)] border border-[var(--border-color)]">
                  <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase block">Interface & Body</span>
                  <span className="font-sans text-sm font-semibold text-[var(--text-primary)]">Inter / Plus Jakarta Sans</span>
                </div>
                <div className="p-2 rounded bg-[var(--bg-card)] border border-[var(--border-color)]">
                  <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase block">Metrics & Tickers</span>
                  <span className="font-mono text-xs font-bold text-[var(--accent-primary)]">JetBrains Mono (0123456789)</span>
                </div>
              </div>
            </div>

            {/* Official Logo Marks */}
            <div className="space-y-3 bg-[var(--bg-secondary)] p-5 rounded-xl border border-[var(--border-color)]">
              <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                Approved Logo Marks
              </h4>
              <div className="space-y-2 text-xs">
                <a
                  href="/artispreneur-logo.png"
                  download="artispreneur-logo.png"
                  className="flex items-center justify-between p-2 rounded bg-[var(--bg-card)] hover:bg-[var(--bg-elevated)] border border-[var(--border-color)] transition-colors group"
                >
                  <div className="flex items-center space-x-2">
                    <img src="/artispreneur-logo.png" alt="Logo" className="w-5 h-5 object-contain" />
                    <span className="font-medium group-hover:text-[var(--accent-primary)]">Official Laurel Badge</span>
                  </div>
                  <Download className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)]" />
                </a>
                <a
                  href="/artispreneur-logo-knockout.png"
                  download="artispreneur-logo-knockout.png"
                  className="flex items-center justify-between p-2 rounded bg-[var(--bg-card)] hover:bg-[var(--bg-elevated)] border border-[var(--border-color)] transition-colors group"
                >
                  <div className="flex items-center space-x-2">
                    <img src="/artispreneur-logo-knockout.png" alt="Knockout" className="w-5 h-5 object-contain" />
                    <span className="font-medium group-hover:text-[var(--accent-primary)]">Transparent Knockout PNG</span>
                  </div>
                  <Download className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)]" />
                </a>
                <a
                  href="/ds-logo.png"
                  download="ds-logo.png"
                  className="flex items-center justify-between p-2 rounded bg-[var(--bg-card)] hover:bg-[var(--bg-elevated)] border border-[var(--border-color)] transition-colors group"
                >
                  <div className="flex items-center space-x-2">
                    <img src="/ds-logo.png" alt="DS Logo" className="w-5 h-5 object-contain" />
                    <span className="font-medium group-hover:text-[var(--accent-primary)]">Diamond Seal Vector</span>
                  </div>
                  <Download className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)]" />
                </a>
              </div>
            </div>
          </div>
        </div>

      </main>

      <NewsletterSignup />
    </div>
  );
}
