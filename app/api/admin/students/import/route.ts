import { NextResponse, type NextRequest } from "next/server";
import Papa from "papaparse";
import { z } from "zod";
import { MAX_CSV_BYTES, MAX_CSV_ROWS } from "@/features/outreach/csv-matcher";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const importBodySchema = z.object({
  csvContent: z.string().min(1),
});

const emailSchema = z.string().trim().email();

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsedBody = importBodySchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json({ error: "CSV content is required." }, { status: 400 });
    }

    if (Buffer.byteLength(parsedBody.data.csvContent, "utf8") > MAX_CSV_BYTES) {
      return NextResponse.json({ error: "CSV exceeds 1 MB limit." }, { status: 400 });
    }

    const parsed = Papa.parse<Record<string, string>>(parsedBody.data.csvContent, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase(),
    });

    if (parsed.data.length > MAX_CSV_ROWS) {
      return NextResponse.json(
        { error: `CSV exceeds ${MAX_CSV_ROWS} row limit.` },
        { status: 400 }
      );
    }

    const store = getDataStore();
    const snapshot = await store.getCampaignSnapshot();
    const collegeLookup = new Map<string, string>();
    for (const col of snapshot.colleges) {
      collegeLookup.set(col.id.toLowerCase(), col.id);
      if (col.short_code) collegeLookup.set(col.short_code.toLowerCase(), col.id);
    }
    const existingEmails = new Set(
      snapshot.students.map((s) => s.normalized_email.toLowerCase())
    );

    let created = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let i = 0; i < parsed.data.length; i++) {
      const row = parsed.data[i];
      const name = (row.name ?? "").trim();
      const email = (row.email ?? "").trim().toLowerCase();
      const collegeRaw = (row.college_id ?? "").trim().toLowerCase();
      const collegeId = collegeLookup.get(collegeRaw);

      if (!name || !emailSchema.safeParse(email).success || !collegeId) {
        skipped++;
        errors.push(`Row ${i + 2}: missing valid name, email, or college_id.`);
        continue;
      }
      if (existingEmails.has(email)) {
        skipped++;
        continue;
      }

      const marketingPerm =
        (row.marketing_permission ?? "").trim().toLowerCase() === "true";

      await store.createStudent({
        name,
        normalized_email: email,
        phone: null,
        roll_number: row.roll_number?.trim() || null,
        college_id: collegeId,
        branch: row.branch?.trim() || "CSE",
        academic_year: row.academic_year?.trim() || "4th Year",
        graduation_year: 2027,
        source: "csv_crm_import",
        marketing_permission: marketingPerm,
        permission_source: marketingPerm ? "csv_import" : null,
        permission_at: marketingPerm ? new Date().toISOString() : null,
        do_not_contact: false,
        lifecycle_status: "identified",
        internal_notes: "",
        is_simulated: false,
      });
      existingEmails.add(email);
      created++;
    }

    return NextResponse.json({ ok: true, created, skipped, errors });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "CSV import failed." },
      { status: 500 }
    );
  }
}
