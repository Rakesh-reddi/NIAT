import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const rejectSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(200),
});

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await request.json();
    const parsed = rejectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid IDs." }, { status: 400 });
    }
    const store = getDataStore();
    const rejected = await store.rejectOutreachItems(parsed.data.ids);
    return NextResponse.json({ ok: true, rejected });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Rejection failed." },
      { status: 500 }
    );
  }
}
