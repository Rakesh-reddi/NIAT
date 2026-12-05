import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { parseAndMatchOutreachCsv } from "@/features/outreach/csv-matcher";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const previewSchema = z.object({
  csvContent: z.string().min(1),
  campaignId: z.string().uuid().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = previewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Provide valid csvContent." },
        { status: 400 }
      );
    }
    const store = getDataStore();
    const snapshot = await store.getCampaignSnapshot(parsed.data.campaignId);

    const result = parseAndMatchOutreachCsv({
      csvContent: parsed.data.csvContent,
      colleges: snapshot.colleges,
      students: snapshot.students,
      campaigns: snapshot.campaigns,
      existingOutreach: snapshot.outreachQueue,
      defaultCampaignId: parsed.data.campaignId ?? snapshot.campaign?.id,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ ok: true, summary: result.summary });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "CSV preview failed." },
      { status: 500 }
    );
  }
}
