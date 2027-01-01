import { NextResponse } from "next/server";

// Online checkout is off: nothing on this site can take payment until the offers
// and the audience figures behind them are confirmed.
export async function POST() {
  return NextResponse.json({ error: "Online checkout is not available." }, { status: 410 });
}
