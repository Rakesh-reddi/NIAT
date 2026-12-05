import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { outboxSummary } from "@/lib/automation/evidence";
import { getDataStore } from "@/lib/db";

const retrySchema = z.object({ id: z.string().uuid() });

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await request.json();
    const parsed = retrySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid outbox ID required." }, { status: 400 });
    }
    const store = getDataStore();
    const event = await store.retryOutboxEvent(parsed.data.id);
    if (!event) {
      return NextResponse.json(
        { error: "Event cannot be retried (it may be completed or awaiting manual review)." },
        { status: 409 }
      );
    }
    return NextResponse.json({ ok: true, event: outboxSummary(event) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Retry failed." },
      { status: 500 }
    );
  }
}
