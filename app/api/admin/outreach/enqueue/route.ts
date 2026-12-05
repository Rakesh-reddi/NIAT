import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const enqueueSchema = z.object({
  items: z
    .array(
      z.object({
        campaignId: z.string().uuid(),
        studentId: z.string().uuid(),
        templateId: z.string().uuid().nullable().optional(),
      })
    )
    .min(1)
    .max(500),
});

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = enqueueSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid outreach enqueue list." },
        { status: 400 }
      );
    }

    const store = getDataStore();
    const snapshot = await store.getCampaignSnapshot();
    const studentMap = new Map(snapshot.students.map((s) => [s.id, s]));

    // Filter server-side so unauthorized/suppressed students never enter queue
    const validItems = parsed.data.items
      .filter((item) => {
        const st = studentMap.get(item.studentId);
        return Boolean(st && st.marketing_permission && !st.do_not_contact);
      })
      .map((item) => ({
        campaignId: item.campaignId,
        studentId: item.studentId,
        templateId: item.templateId ?? null,
      }));

    const result = await store.enqueueOutreachItems(validItems);
    return NextResponse.json({
      ok: true,
      added: result.added,
      skippedDuplicates: result.skippedDuplicates,
      excludedUnauthorized: parsed.data.items.length - validItems.length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to enqueue outreach." },
      { status: 500 }
    );
  }
}
