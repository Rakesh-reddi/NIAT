import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const createStudentSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().max(24).nullable().optional(),
  roll_number: z.string().trim().max(40).nullable().optional(),
  college_id: z.string().uuid(),
  branch: z.string().trim().min(2).max(80),
  academic_year: z.string().trim().min(1).max(40),
  graduation_year: z.number().int().min(2020).max(2035).nullable().optional(),
  source: z.string().trim().default("manual_crm"),
  marketing_permission: z.boolean().default(false),
  do_not_contact: z.boolean().default(false),
  lifecycle_status: z
    .enum(["identified", "invited", "registered", "confirmed", "attended", "no_show"])
    .default("identified"),
  internal_notes: z.string().default(""),
});

export async function GET(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot();
  const q = request.nextUrl.searchParams.get("q")?.trim().toLowerCase() ?? "";
  const collegeId = request.nextUrl.searchParams.get("collegeId") ?? "";
  const lifecycle = request.nextUrl.searchParams.get("lifecycle") ?? "";
  const permission = request.nextUrl.searchParams.get("permission") ?? "";

  let items = snapshot.students;
  if (q) {
    items = items.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.normalized_email.toLowerCase().includes(q) ||
        (s.roll_number ?? "").toLowerCase().includes(q)
    );
  }
  if (collegeId) items = items.filter((s) => s.college_id === collegeId);
  if (lifecycle) items = items.filter((s) => s.lifecycle_status === lifecycle);
  if (permission === "opted_in") {
    items = items.filter((s) => s.marketing_permission && !s.do_not_contact);
  } else if (permission === "no_permission") {
    items = items.filter((s) => !s.marketing_permission || s.do_not_contact);
  }

  return NextResponse.json({ students: items, total: items.length });
}

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await request.json();
    const parsed = createStudentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid student payload." },
        { status: 400 }
      );
    }
    const store = getDataStore();
    const student = await store.createStudent({
      name: parsed.data.name,
      normalized_email: parsed.data.email,
      phone: parsed.data.phone || null,
      roll_number: parsed.data.roll_number || null,
      college_id: parsed.data.college_id,
      branch: parsed.data.branch,
      academic_year: parsed.data.academic_year,
      graduation_year: parsed.data.graduation_year ?? null,
      source: parsed.data.source,
      marketing_permission: parsed.data.marketing_permission,
      permission_source: parsed.data.marketing_permission ? "admin_crm" : null,
      permission_at: parsed.data.marketing_permission
        ? new Date().toISOString()
        : null,
      do_not_contact: parsed.data.do_not_contact,
      lifecycle_status: parsed.data.lifecycle_status,
      internal_notes: parsed.data.internal_notes,
      is_simulated: false,
    });
    return NextResponse.json({ student }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create student." },
      { status: 500 }
    );
  }
}
