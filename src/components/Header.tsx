"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, Menu, X } from "lucide-react";
import { CommandMenu } from "./CommandMenu";
import { useAuth } from "./AuthContext";

interface HeaderProps {
  onSearchOpen?: () => void;
  onSubscribeClick?: () => void;
}

const PRIMARY_NAV = [
  { href: "/news", label: "Today" },
  { href: "/topics/financial", label: "Business" },
  { href: "/topics/streaming", label: "Streaming" },
  { href: "/#daily-broadcast", label: "Broadcast" },
  { href: "/library", label: "Library" },
];

export function Header({ onSearchOpen }: HeaderProps) {
  const { user } = useAuth();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandMenuOpen, setCommandMenuOpen] = useState(false);

  const handleSearchClick = () => {
    if (onSearchOpen) {
      onSearchOpen();
    } else {
      setCommandMenuOpen(true);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-50 w-full bg-[var(--bg-primary)]/95 backdrop-blur-md border-b border-[var(--border-color)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-8">
            {/* Zone 1: Single-line Brand Wordmark */}
            <Link
              href="/"
              className="flex items-center gap-2.5 group shrink-0 whitespace-nowrap"
            >
              <img
                src="/artispreneur-logo.png"
                alt="Artispreneur — Artist Daily News"
                className="w-8 h-8 object-contain shrink-0 transition-transform duration-200 group-hover:scale-[1.03]"
              />
              <span className="font-serif font-black text-[17px] sm:text-lg tracking-tight leading-none text-[var(--text-primary)] whitespace-nowrap">
                ARTIST DAILY{" "}
                <span className="text-[var(--accent-primary)]">NEWS</span>
              </span>
            </Link>

            {/* Zone 2: 5 Single-Line Editorial Navigation Links */}
            <nav
              aria-label="Primary sections"
              className="hidden lg:flex items-center gap-8"
            >
              {PRIMARY_NAV.map((item) => {
                const isActive =
                  item.href !== "/#daily-broadcast" &&
                  pathname?.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative text-[13px] font-medium tracking-tight whitespace-nowrap shrink-0 py-1 transition-colors ${
                      isActive
                        ? "text-[var(--text-primary)] font-semibold"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-[var(--accent-primary)]"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Zone 3: Search + Primary CTA */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleSearchClick}
                aria-label="Search articles and resources"
                className="inline-flex items-center gap-2 h-9 px-3 rounded-md text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Search</span>
                <kbd className="hidden md:inline-flex items-center font-mono text-[10px] text-[var(--text-muted)] pl-1">
                  ⌘K
                </kbd>
              </button>

              {user ? (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 h-9 px-4 rounded-md bg-[var(--text-primary)] text-[var(--bg-primary)] text-xs font-semibold tracking-tight hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                >
                  <span className="w-5 h-5 rounded-full bg-[var(--accent-primary)] flex items-center justify-center text-white text-[10px] font-bold">
                    {user.name?.[0] || "U"}
                  </span>
                  <span className="hidden sm:inline">Dashboard</span>
                </Link>
              ) : (
                <Link
                  href="/newsletters"
                  className="hidden sm:inline-flex items-center justify-center h-9 px-4 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white text-xs font-semibold tracking-tight transition-colors whitespace-nowrap shrink-0"
                >
                  Daily Brief
                </Link>
              )}

              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Toggle navigation menu"
                className="lg:hidden p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] rounded-md transition-colors cursor-pointer"
              >
                {mobileMenuOpen ? (
                  <X className="w-5 h-5" />
                ) : (
                  <Menu className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[var(--border-color)] bg-[var(--bg-card)]">
            <div className="px-4 py-5 space-y-4">
              <nav className="flex flex-col divide-y divide-[var(--border-subtle)]">
                {PRIMARY_NAV.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-3 text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors"
                  >
                    {item.label}
                  </Link>
                ))}
                <Link
                  href="/resources"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-3 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  Top 100 Resources
                </Link>
                <Link
                  href="/podcasts"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-3 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  Audio &amp; Podcasts
                </Link>
                <Link
                  href="/tools"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-3 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  Financial Lab
                </Link>
              </nav>

              <div className="pt-2 flex items-center gap-3">
                <Link
                  href="/newsletters"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 text-center py-2.5 px-4 rounded-md bg-[var(--accent-primary)] text-white text-xs font-semibold"
                >
                  Get the Daily Brief
                </Link>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 px-4 rounded-md border border-[var(--border-color)] text-[var(--text-primary)] text-xs font-medium"
                >
                  Account
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>
      <CommandMenu
        isOpen={commandMenuOpen}
        onClose={() => setCommandMenuOpen(false)}
      />
    </>
  );
}
