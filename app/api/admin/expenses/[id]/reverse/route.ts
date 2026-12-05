import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

const reverseSchema = z.object({
  description: z.string().trim().min(3).max(300),
});

export async function POST(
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
    const parsed = reverseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Provide a reversal reason." },
        { status: 400 }
      );
    }
    const store = getDataStore();
    const reversal = await store.reverseExpense(id, parsed.data.description);
    if (!reversal) {
      return NextResponse.json(
        { error: "Expense not found or already reversed." },
        { status: 409 }
      );
    }
    return NextResponse.json({ reversal }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Reversal failed." },
      { status: 500 }
    );
  }
}
