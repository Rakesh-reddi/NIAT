import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const updateStudentSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(24).nullable().optional(),
  roll_number: z.string().trim().max(40).nullable().optional(),
  college_id: z.string().uuid().optional(),
  branch: z.string().trim().min(2).max(80).optional(),
  academic_year: z.string().trim().min(1).max(40).optional(),
  graduation_year: z.number().int().min(2020).max(2035).nullable().optional(),
  marketing_permission: z.boolean().optional(),
  do_not_contact: z.boolean().optional(),
  lifecycle_status: z
    .enum(["identified", "invited", "registered", "confirmed", "attended", "no_show"])
    .optional(),
  internal_notes: z.string().optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { id } = await context.params;
  const store = getDataStore();
  const details = await store.getStudentDetails(id);
  if (!details.student) {
    return NextResponse.json({ error: "Student not found." }, { status: 404 });
  }
  return NextResponse.json(details);
}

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
    const parsed = updateStudentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid student update." },
        { status: 400 }
      );
    }
    const store = getDataStore();
    const patch: Record<string, unknown> = { ...parsed.data };
    if (parsed.data.marketing_permission === true) {
      patch.permission_at = new Date().toISOString();
      patch.permission_source = "admin_crm_update";
    }
    const student = await store.updateStudent(id, patch as never);
    if (!student) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }
    return NextResponse.json({ student });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update student." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActor(["admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { id } = await context.params;
  const store = getDataStore();
  const deleted = await store.deleteStudent(id);
  if (!deleted) {
    return NextResponse.json({ error: "Student not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
