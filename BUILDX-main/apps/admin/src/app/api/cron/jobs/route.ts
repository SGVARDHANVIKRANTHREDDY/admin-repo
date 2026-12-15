import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  return NextResponse.json(
    {
      error:
        "Background jobs are disabled until the production queue and job-run schema is verified.",
    },
    { status: 410 },
  );
}
