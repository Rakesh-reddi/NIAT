import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { outboxSummary } from "@/lib/automation/evidence";
import { getDataStore } from "@/lib/db";

const resolveSchema = z.object({
  id: z.string().uuid(),
  resolution: z.enum(["completed", "failed"]),
  providerReference: z.string().max(200).nullable().optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await request.json();
    const parsed = resolveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid review payload." }, { status: 400 });
    }
    const store = getDataStore();
    const event = await store.resolveOutboxNeedsReview(
      parsed.data.id,
      parsed.data.resolution,
      parsed.data.providerReference ?? null
    );
    if (!event) {
      return NextResponse.json(
        { error: "Event not found or not in needs_review state." },
        { status: 409 }
      );
    }
    return NextResponse.json({ ok: true, event: outboxSummary(event) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Resolution failed." },
      { status: 500 }
    );
  }
}
