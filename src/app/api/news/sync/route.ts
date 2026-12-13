import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { syncDailyRssFeeds, getCachedDailySyncStatus } from "@/lib/rss-sync";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const result = await syncDailyRssFeeds({
      force: true,
      mode: "manual",
      maxFeeds: 22,
    });

    const { inserted, updated } = await db.articles.upsertMany(result.articles);

    revalidatePath("/");
    revalidatePath("/news");

    return NextResponse.json({
      success: true,
      ingestedCount: result.articles.length,
      newInserted: inserted,
      existingUpdated: updated,
      feedsAttempted: result.status.feedsAttempted,
      feedsSucceeded: result.status.feedsSucceeded,
      lastSyncedAt: result.status.lastSyncedAt,
      newestHeadline: result.articles[0]?.title || null,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error("[API News Sync Error]", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to synchronize RSS feeds.",
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    success: true,
    status: getCachedDailySyncStatus(),
  });
}
