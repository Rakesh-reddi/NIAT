import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const allocationsSchema = z.object({
  campaignId: z.string().uuid(),
  allocations: z.array(
    z.object({
      channel: z.string().min(1),
      allocated_amount_paise: z.number().int().min(0),
    })
  ),
});

export async function PUT(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await request.json();
    const parsed = allocationsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid budget allocations." }, { status: 400 });
    }
    const store = getDataStore();
    const saved = await store.upsertBudgetAllocations(
      parsed.data.campaignId,
      parsed.data.allocations
    );
    return NextResponse.json({ allocations: saved });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save allocations." },
      { status: 500 }
    );
  }
}
