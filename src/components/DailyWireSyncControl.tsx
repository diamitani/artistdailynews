"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

interface DailyWireSyncControlProps {
  lastSyncedAt: string | null;
  feedsSucceeded: number;
  dateKey: string;
}

export function DailyWireSyncControl({
  lastSyncedAt,
  feedsSucceeded,
  dateKey,
}: DailyWireSyncControlProps) {
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const formattedSyncTime = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        timeZone: "America/Chicago",
      })
    : null;

  const handleRefresh = async () => {
    if (syncing) return;
    setSyncing(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/news/sync", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        const count = data?.status?.feedsSucceeded || feedsSucceeded;
        setFeedback(`Synced ${count} feeds`);
        router.refresh();
      } else {
        setFeedback("Wire up to date");
      }
    } catch {
      setFeedback("Sync retry available");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="inline-flex items-center gap-3 font-mono text-[11px] text-[var(--text-muted)]">
      <span className="hidden sm:inline">
        {feedback
          ? feedback
          : formattedSyncTime
            ? `RSS synced ${formattedSyncTime} CT`
            : `Edition ${dateKey}`}
        {feedsSucceeded > 0 && !feedback ? ` · ${feedsSucceeded} feeds` : ""}
      </span>

      <button
        type="button"
        onClick={handleRefresh}
        disabled={syncing}
        className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors disabled:opacity-50 cursor-pointer"
        title="Pull the latest daily RSS dispatches now"
      >
        <RefreshCw className={`w-3 h-3 ${syncing ? "animate-spin" : ""}`} />
        <span className="font-semibold">{syncing ? "Syncing..." : "Refresh Wire"}</span>
      </button>
    </div>
  );
}
