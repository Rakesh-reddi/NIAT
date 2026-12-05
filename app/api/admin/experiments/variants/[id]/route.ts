import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const updateVariantSchema = z.object({
  recorded_reach: z.number().int().min(0).nullable().optional(),
  expenditure_paise: z.number().int().min(0).optional(),
  marketing_copy: z.string().trim().min(3).max(1000).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { id } = await context.params;
  try {
    const body = await request.json();
    const parsed = updateVariantSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid variant update." }, { status: 400 });
    }
    const store = getDataStore();
    const variant = await store.updateExperimentVariant(id, parsed.data);
    if (!variant) {
      return NextResponse.json({ error: "Variant not found." }, { status: 404 });
    }
    return NextResponse.json({ variant });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Variant update failed." },
      { status: 500 }
    );
  }
}
