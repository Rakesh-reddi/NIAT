import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const toggleSchema = z.object({ active: z.boolean() });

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
    const parsed = toggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid toggle payload." }, { status: 400 });
    }
    const store = getDataStore();
    const updated = await store.toggleTrackingLink(id, parsed.data.active);
    if (!updated) {
      return NextResponse.json({ error: "Tracking link not found." }, { status: 404 });
    }
    return NextResponse.json({ trackingLink: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update link." },
      { status: 500 }
    );
  }
}
