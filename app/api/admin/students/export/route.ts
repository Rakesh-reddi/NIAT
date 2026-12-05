import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";
import { buildSafeCsv } from "@/lib/security/csv";

export async function GET() {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot();
  const collegeMap = new Map(snapshot.colleges.map((c) => [c.id, c.name]));

  const headers = [
    "id",
    "name",
    "email",
    "roll_number",
    "college",
    "branch",
    "academic_year",
    "lifecycle_status",
    "marketing_permission",
    "do_not_contact",
    "source",
    "created_at",
  ];

  const rows = snapshot.students.map((s) => [
    s.id,
    s.name,
    s.normalized_email,
    s.roll_number ?? "",
    collegeMap.get(s.college_id) ?? "",
    s.branch,
    s.academic_year,
    s.lifecycle_status,
    s.marketing_permission ? "true" : "false",
    s.do_not_contact ? "true" : "false",
    s.source,
    s.created_at,
  ]);

  const csv = buildSafeCsv(headers, rows);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="students-crm-export.csv"',
    },
  });
}
