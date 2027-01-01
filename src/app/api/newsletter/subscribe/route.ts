import { NextResponse } from "next/server";

// No signups are collected until there is a real send behind them.
export async function POST() {
  return NextResponse.json({ error: "The newsletter is not open for signups yet." }, { status: 410 });
}
