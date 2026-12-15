import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      error:
        "Inbound email processing is disabled; production has no verified inbox message tables. Use support tickets instead.",
    },
    { status: 410 },
  );
}
