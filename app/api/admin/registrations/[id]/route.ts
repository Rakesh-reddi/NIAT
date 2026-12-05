import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const regPatchSchema = z.object({
  status: z
    .enum(["registered", "confirmed", "attended", "no_show", "cancelled"])
    .optional(),
  attendanceStatus: z.enum(["attended", "no_show", "partial"]).optional(),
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
    const parsed = regPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status payload." }, { status: 400 });
    }
    const store = getDataStore();
    let registration = null;
    if (parsed.data.status) {
      registration = await store.updateRegistrationStatus(id, parsed.data.status);
    }
    let attendance = null;
    if (parsed.data.attendanceStatus) {
      attendance = await store.recordAttendance(id, parsed.data.attendanceStatus);
    }
    return NextResponse.json({ ok: true, registration, attendance });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed." },
      { status: 500 }
    );
  }
}
