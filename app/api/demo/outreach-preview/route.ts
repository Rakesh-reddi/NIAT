import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { parseAndMatchOutreachCsv } from "@/features/outreach/csv-matcher";
import { getDataStore } from "@/lib/db";
import { getDemoSessionIdFromCookies } from "@/lib/demo/session";
import { isPublicDemoEnabled, validateEnv } from "@/lib/env";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getPublicDemoSnapshot } from "@/lib/demo/snapshot";

const previewSchema = z.object({
  csvContent: z.string().min(1).max(100_000),
});

export async function POST(request: NextRequest) {
  if (!isPublicDemoEnabled() || !validateEnv().valid) {
    return NextResponse.json({ error: "Demo unavailable." }, { status: 403 });
  }
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!checkRateLimit(`demo-csv:${ip}`, 20, 60_000).allowed) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = previewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Provide valid CSV text." }, { status: 400 });
    }

    const demoSessionId = await getDemoSessionIdFromCookies();
    const store = getDataStore();
    const demo = await getPublicDemoSnapshot(store, demoSessionId);
    if (!demo) {
      return NextResponse.json({ error: "Demo campaign not seeded." }, { status: 404 });
    }
    const { snapshot } = demo;

    const matched = parseAndMatchOutreachCsv({
      csvContent: parsed.data.csvContent,
      colleges: snapshot.colleges,
      students: snapshot.students,
      campaigns: snapshot.campaigns,
      existingOutreach: snapshot.outreachQueue,
      defaultCampaignId: snapshot.campaign?.id,
    });

    if (!matched.ok) {
      return NextResponse.json({ error: matched.error }, { status: 400 });
    }

    // Mask emails in anonymous demo response
    const sanitizedSummary = {
      ...matched.summary,
      rows: matched.summary.rows.map((r) => ({
        ...r,
        matchedStudentEmail: r.matchedStudentEmail
          ? r.matchedStudentEmail.replace(/(^.{2}).*(@.*$)/, "$1***$2")
          : undefined,
      })),
    };

    return NextResponse.json({ ok: true, summary: sanitizedSummary });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "CSV preview failed." },
      { status: 500 }
    );
  }
}
