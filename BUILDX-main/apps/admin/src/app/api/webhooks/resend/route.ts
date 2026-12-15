import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      error:
        "Email delivery webhooks are disabled until their event tables and processing functions are verified in production.",
    },
    { status: 410 },
  );
}
