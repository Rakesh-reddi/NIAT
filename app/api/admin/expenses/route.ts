import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const createExpenseSchema = z.object({
  campaign_id: z.string().uuid(),
  channel: z.string().trim().min(2).max(60),
  partner_id: z.string().uuid().nullable().optional(),
  description: z.string().trim().min(3).max(300),
  amount_paise: z.number().int().positive("Expense amount must be greater than zero."),
  expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function GET(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const campaignId = request.nextUrl.searchParams.get("campaignId") ?? undefined;
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot(campaignId);
  return NextResponse.json({
    expenses: snapshot.expenses,
    budgetAllocations: snapshot.budgetAllocations,
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const body = await request.json();
    const parsed = createExpenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid expense entry." },
        { status: 400 }
      );
    }
    const store = getDataStore();
    const campaign = await store.getCampaignById(parsed.data.campaign_id);
    const expense = await store.createExpense({
      campaign_id: parsed.data.campaign_id,
      channel: parsed.data.channel,
      partner_id: parsed.data.partner_id ?? null,
      description: parsed.data.description,
      amount_paise: parsed.data.amount_paise,
      expense_date: parsed.data.expense_date,
      is_simulated: campaign?.mode === "demo",
    });
    return NextResponse.json({ expense }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to record expense." },
      { status: 500 }
    );
  }
}
