import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseServerKey } from "../lib/env";
import { buildDemoDataset } from "../lib/seed/demo-dataset";

function sqlEscape(val: unknown): string {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
  if (typeof val === "number") return String(val);
  if (Array.isArray(val)) {
    const items = val.map((v) => `'${String(v).replace(/'/g, "''")}'`).join(", ");
    return `ARRAY[${items}]::TEXT[]`;
  }
  if (typeof val === "object") {
    return `'${JSON.stringify(val).replace(/'/g, "''")}'::jsonb`;
  }
  return `'${String(val).replace(/'/g, "''")}'`;
}

export function generateSeedSql(): string {
  const data = buildDemoDataset();
  const lines: string[] = [
    "-- ============================================================================",
    "-- Campus Growth Engine — seed.sql (Deterministic Simulated Demo Dataset)",
    "-- Generates 1 campaign (AI60-001), 15 colleges, 20 partners, 450 students,",
    "-- 347 simulated registrations (207 campus, 108 referral, 32 email),",
    "-- ₹1,100 expenses, 3 experiments, templates, and simulated logs.",
    "-- ============================================================================",
    "BEGIN;",
    "",
  ];

  const insertBlock = <T extends object>(
    table: string,
    rows: T[],
    columns: Array<keyof T>
  ) => {
    if (rows.length === 0) return;
    lines.push(`INSERT INTO public.${table} (${columns.join(", ")}) VALUES`);
    const tuples = rows.map(
      (r) =>
        `  (${columns.map((col) => sqlEscape(r[col])).join(", ")})`
    );
    lines.push(tuples.join(",\n"));
    lines.push("ON CONFLICT DO NOTHING;");
    lines.push("");
  };

  insertBlock("colleges", data.colleges, [
    "id", "short_code", "name", "city", "state", "website",
    "relevant_branches", "estimated_eligible_reach", "partnership_status",
    "notes", "is_simulated", "created_at",
  ]);
  insertBlock("campus_partners", data.campus_partners, [
    "id", "college_id", "name", "email", "partner_type", "status",
    "last_contact_at", "next_action", "notes", "is_simulated", "created_at", "updated_at",
  ]);
  insertBlock("campaigns", data.campaigns, [
    "id", "code", "slug", "name", "description", "target_registrations",
    "budget_paise", "start_at", "end_at", "workshop_at", "workshop_url",
    "status", "mode", "settings", "created_at", "updated_at",
  ]);
  insertBlock("campaign_partners", data.campaign_partners, [
    "id", "campaign_id", "partner_id", "registration_target", "status", "created_at",
  ]);
  insertBlock("students", data.students, [
    "id", "name", "normalized_email", "phone", "roll_number", "college_id",
    "branch", "academic_year", "graduation_year", "source",
    "marketing_permission", "permission_source", "permission_at",
    "do_not_contact", "lifecycle_status", "internal_notes",
    "is_simulated", "created_at", "updated_at",
  ]);
  insertBlock("student_notes", data.student_notes, [
    "id", "student_id", "author_id", "note", "created_at",
  ]);
  insertBlock("tracking_links", data.tracking_links, [
    "id", "campaign_id", "code", "source", "medium", "content_variant",
    "owner_type", "owner_id", "active", "created_at",
  ]);
  insertBlock("registrations", data.registrations, [
    "id", "campaign_id", "student_id", "normalized_email", "college_id",
    "source", "tracking_link_id", "partner_id", "referred_by_student_id",
    "referral_code", "referral_access_token", "status",
    "workshop_communication_permission", "utm_metadata",
    "is_simulated", "registered_at",
  ]);
  insertBlock("communication_templates", data.communication_templates, [
    "id", "campaign_id", "channel", "name", "subject", "body",
    "variant_label", "created_at", "updated_at",
  ]);
  insertBlock("outreach_queue", data.outreach_queue, [
    "id", "campaign_id", "student_id", "status", "approval_status",
    "approved_by", "approved_at", "template_id", "provider_reference",
    "error_reason", "created_at", "updated_at",
  ]);
  insertBlock("communication_logs", data.communication_logs, [
    "id", "campaign_id", "student_id", "channel", "message_type",
    "provider_reference", "status", "is_simulated", "created_at",
  ]);
  insertBlock("automation_outbox", data.automation_outbox, [
    "id", "event_type", "campaign_id", "entity_id", "payload",
    "idempotency_key", "status", "attempts", "next_attempt_at",
    "lease_until", "claim_token", "provider_reference", "last_error",
    "is_simulated", "created_at", "updated_at",
  ]);
  insertBlock("activity_logs", data.activity_logs, [
    "id", "campaign_id", "actor_id", "entity_type", "entity_id",
    "action", "status", "metadata", "is_simulated", "created_at",
  ]);
  insertBlock("expenses", data.expenses, [
    "id", "campaign_id", "channel", "partner_id", "description",
    "amount_paise", "entry_type", "reverses_expense_id", "expense_date",
    "is_simulated", "created_at",
  ]);
  insertBlock("budget_allocations", data.budget_allocations, [
    "id", "campaign_id", "channel", "allocated_amount_paise",
  ]);
  insertBlock("experiments", data.experiments, [
    "id", "campaign_id", "name", "hypothesis", "channel",
    "audience_definition", "primary_metric", "success_threshold",
    "status", "start_at", "end_at", "decision", "learning_notes", "created_at",
  ]);
  insertBlock("experiment_variants", data.experiment_variants, [
    "id", "experiment_id", "name", "tracking_link_id", "marketing_copy",
    "recorded_reach", "expenditure_paise", "created_at",
  ]);
  insertBlock("analytics_events", data.analytics_events, [
    "id", "campaign_id", "tracking_link_id", "event_type",
    "anonymous_session_id", "is_simulated", "created_at",
  ]);

  lines.push("COMMIT;");
  return lines.join("\n");
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const writeSqlOnly = args.has("--sql-only");

  const sql = generateSeedSql();
  const seedSqlPath = resolve(process.cwd(), "supabase/seed.sql");
  writeFileSync(seedSqlPath, sql, "utf8");
  console.log(`Generated ${seedSqlPath} (${sql.length} bytes).`);

  if (writeSqlOnly) return;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const { key: serviceKey } = getSupabaseServerKey(process.env);
  if (!supabaseUrl || !serviceKey) {
    console.log(
      "Supabase credentials not set in environment; skipping live DB upsert. Use supabase/seed.sql in Supabase SQL Editor or configure .env.local."
    );
    return;
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const data = buildDemoDataset();
  const upsertTable = async (table: string, rows: unknown[]) => {
    if (rows.length === 0) return;
    const chunkSize = 200;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      const { error } = await supabase.from(table).upsert(chunk as never[], {
        onConflict: "id",
      });
      if (error) {
        throw new Error(`Seed failed on ${table}: ${error.message}`);
      }
    }
  };

  await upsertTable("colleges", data.colleges);
  await upsertTable("campus_partners", data.campus_partners);
  await upsertTable("campaigns", data.campaigns);
  await upsertTable("campaign_partners", data.campaign_partners);
  await upsertTable("students", data.students);
  await upsertTable("student_notes", data.student_notes);
  await upsertTable("tracking_links", data.tracking_links);
  await upsertTable("registrations", data.registrations);
  await upsertTable("communication_templates", data.communication_templates);
  await upsertTable("outreach_queue", data.outreach_queue);
  await upsertTable("communication_logs", data.communication_logs);
  await upsertTable("automation_outbox", data.automation_outbox);
  await upsertTable("activity_logs", data.activity_logs);
  await upsertTable("expenses", data.expenses);
  await upsertTable("budget_allocations", data.budget_allocations);
  await upsertTable("experiments", data.experiments);
  await upsertTable("experiment_variants", data.experiment_variants);
  await upsertTable("analytics_events", data.analytics_events);

  console.log("Successfully seeded Supabase PostgreSQL demo dataset!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
